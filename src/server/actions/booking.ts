import { z } from "zod";

import { resolverParametrosBarbero } from "../../lib/availability";
import { normalizeMxPhone } from "../../lib/phone";
import { now as currentTime, utcToLocal } from "../../lib/time";
import type { Database } from "../db";
import { getAvailability } from "../queries/availability";
import { getBarberiaBySlug } from "../queries/barberias";
import {
  getBarberoById,
  getServicio,
  getServicioForBarber,
} from "../queries/catalog";
import type { EffectiveService } from "../queries/catalog";
import { createBookingRecord } from "../bookings/core";
import { generateToken, hashToken } from "../tokens";
import { isoUtcSchema, uuidSchema } from "../validation";
import type { CreateBookingResult } from "./types";

const MAX_FUTURE_CONFIRMED = 3;

const createBookingSchema = z.object({
  slug: z.string().min(1, "El slug es obligatorio"),
  servicioId: uuidSchema,
  barberoId: z.union([uuidSchema, z.literal("any")]),
  start: isoUtcSchema,
  nombre: z.string().min(1, "El nombre es obligatorio").max(200),
  telefono: z.string().min(1, "El teléfono es obligatorio"),
  origen: z.enum(["web", "manual"]),
  now: z.date().optional(),
});

export interface CreateBookingInput {
  slug: string;
  servicioId: string;
  barberoId: string | "any";
  start: string;
  nombre: string;
  telefono: string;
  origen: "web" | "manual";
  now?: Date;
}

type AttemptResult =
  | {
      kind: "ok";
      citaId: string;
      inicio: string;
      fin: string;
      totalCentavos: number;
      barberoId: string;
      tarjetaToken: string | null;
    }
  | { kind: "slot_taken" }
  | { kind: "limit" }
  | { kind: "error" };

export async function createBooking(
  input: CreateBookingInput,
  database: Database
): Promise<CreateBookingResult> {
  const parsed = createBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;
  const telefono = normalizeMxPhone(data.telefono);
  if (!telefono) {
    return { ok: false, code: "TELEFONO_INVALIDO" };
  }

  const barberia = await getBarberiaBySlug(data.slug, database);
  if (!barberia) {
    return { ok: false, code: "BARBERIA_NO_ENCONTRADA" };
  }

  if (!(await getServicio(barberia.id, data.servicioId, database))) {
    return { ok: false, code: "SERVICIO_NO_ENCONTRADO" };
  }

  const now = data.now ?? currentTime();
  const startDate = new Date(data.start);
  const localDate = utcToLocal(startDate, barberia.timezone).fecha;

  let candidateBarberIds: string[] = [];

  try {
    if (data.barberoId === "any") {
      const slots = await getAvailability(
        {
          slug: data.slug,
          date: localDate,
          servicioId: data.servicioId,
          barberoId: "any",
          now,
        },
        database
      );
      const slot = slots.find(
        (candidate) => candidate.start.getTime() === startDate.getTime()
      );
      if (!slot) {
        return { ok: false, code: "SLOT_NO_DISPONIBLE" };
      }
      candidateBarberIds = slot.barberIds;
    } else {
      const barbero = await getBarberoById(
        barberia.id,
        data.barberoId,
        database
      );
      if (!barbero) {
        return { ok: false, code: "BARBERO_NO_ENCONTRADO" };
      }

      const slots = await getAvailability(
        {
          slug: data.slug,
          date: localDate,
          servicioId: data.servicioId,
          barberoId: data.barberoId,
          now,
        },
        database
      );
      const available = slots.some(
        (candidate) => candidate.getTime() === startDate.getTime()
      );
      if (!available) {
        return { ok: false, code: "SLOT_NO_DISPONIBLE" };
      }
      candidateBarberIds = [data.barberoId];
    }
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }

  if (candidateBarberIds.length === 0) {
    return { ok: false, code: "SLOT_NO_DISPONIBLE" };
  }

  const token = generateToken();
  const tokenHash = hashToken(token);

  const attempt = async (
    barberoId: string,
    effective: EffectiveService
  ): Promise<AttemptResult> => {
    const barbero = await getBarberoById(barberia.id, barberoId, database);
    if (!barbero) {
      return { kind: "error" };
    }

    const parametros = resolverParametrosBarbero(barberia, barbero);

    const record = await createBookingRecord(database, {
      barberiaId: barberia.id,
      barberoId,
      clienteNombre: data.nombre,
      telefonoE164: telefono,
      inicio: startDate,
      duracionMin: effective.duracionMin,
      bufferMin: parametros.bufferMin,
      origen: data.origen,
      tokenHash,
      effective,
      now,
      limiteCitas: MAX_FUTURE_CONFIRMED,
    });

    if (record.ok) {
      return {
        kind: "ok",
        citaId: record.citaId,
        inicio: record.inicio,
        fin: record.fin,
        totalCentavos: record.totalCentavos,
        barberoId: record.barberoId,
        tarjetaToken: record.tarjetaToken,
      };
    }

    if (record.code === "LIMITE_CITAS") {
      return { kind: "limit" };
    }

    if (record.code === "SLOT_TOMADO") {
      return { kind: "slot_taken" };
    }

    return { kind: "error" };
  };

  for (const barberoId of candidateBarberIds) {
    const effective = await getServicioForBarber(
      barberia.id,
      barberoId,
      data.servicioId,
      database
    );
    if (!effective) {
      if (data.barberoId !== "any") {
        return { ok: false, code: "SERVICIO_NO_ENCONTRADO" };
      }
      continue;
    }

    const result = await attempt(barberoId, effective);

    if (result.kind === "ok") {
      return {
        ok: true,
        citaId: result.citaId,
        token,
        inicio: result.inicio,
        fin: result.fin,
        totalCentavos: result.totalCentavos,
        barberoId: result.barberoId,
        tarjetaToken: result.tarjetaToken,
      };
    }

    if (result.kind === "limit") {
      return { ok: false, code: "LIMITE_CITAS" };
    }

    if (result.kind === "error") {
      return { ok: false, code: "ERROR_INTERNO" };
    }
  }

  return { ok: false, code: "SLOT_TOMADO" };
}
