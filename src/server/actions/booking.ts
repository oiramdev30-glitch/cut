import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";

import { cita_servicios, citas, clientes } from "../../db/schema";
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
    }
  | { kind: "slot_taken" }
  | { kind: "limit" }
  | { kind: "error" };

function getRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  return value as Record<string, unknown>;
}

function isSlotTakenError(error: unknown): boolean {
  const cause = getRecord(error)?.cause;

  return [error, cause].some((candidate) => {
    const record = getRecord(candidate);
    return (
      record?.code === "23P01" &&
      record.constraint_name === "citas_sin_traslape"
    );
  });
}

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

  const servicio = await getServicio(barberia.id, data.servicioId, database);
  if (!servicio) {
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
    const fin = new Date(
      startDate.getTime() +
        (effective.duracionMin + barberia.bufferMin) * 60_000
    );

    try {
      return await database.transaction(async (tx) => {
        const [cliente] = await tx
          .insert(clientes)
          .values({
            barberiaId: barberia.id,
            nombre: data.nombre,
            telefonoE164: telefono,
          })
          .onConflictDoUpdate({
            target: [clientes.barberiaId, clientes.telefonoE164],
            set: { nombre: data.nombre },
          })
          .returning();

        const [futureCount] = await tx
          .select({ value: count() })
          .from(citas)
          .where(
            and(
              eq(citas.barberiaId, barberia.id),
              eq(citas.clienteId, cliente.id),
              eq(citas.estado, "confirmada"),
              gte(citas.inicio, now.toISOString())
            )
          );

        if (futureCount.value >= MAX_FUTURE_CONFIRMED) {
          return { kind: "limit" };
        }

        const [cita] = await tx
          .insert(citas)
          .values({
            barberiaId: barberia.id,
            barberoId,
            clienteId: cliente.id,
            inicio: startDate.toISOString(),
            fin: fin.toISOString(),
            estado: "confirmada",
            origen: data.origen,
            tokenHash,
            totalCentavos: effective.precioCentavos,
          })
          .returning();

        await tx.insert(cita_servicios).values({
          citaId: cita.id,
          servicioId: servicio.id,
          nombre: servicio.nombre,
          duracionMin: effective.duracionMin,
          precioCentavos: effective.precioCentavos,
        });

        return {
          kind: "ok",
          citaId: cita.id,
          inicio: new Date(cita.inicio).toISOString(),
          fin: new Date(cita.fin).toISOString(),
          totalCentavos: effective.precioCentavos,
          barberoId,
        };
      });
    } catch (error) {
      if (isSlotTakenError(error)) {
        return { kind: "slot_taken" };
      }
      return { kind: "error" };
    }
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
