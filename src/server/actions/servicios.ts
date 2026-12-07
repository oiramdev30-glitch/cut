import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { barbero_servicios, barberos, servicios } from "../../db/schema";
import { parsePesosToCentavos } from "../../lib/money";
import type { Database } from "../db";
import { puede } from "../permissions";
import { getBarberiaById } from "../queries/barberias";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import type {
  ServicioErrorCode,
  ServicioMutationResult,
} from "./types";

const servicioSchema = z.object({
  nombre: z.string().trim().min(1).max(60),
  duracionMin: z.number().int(),
  precio: z.string().trim().min(1),
  orden: z.number().int().min(0).max(9999),
});

const servicioIdSchema = z.string().uuid();

export interface CrearServicioInput {
  context: SessionContext | null;
  nombre: string;
  duracionMin: number;
  precio: string;
  orden?: number;
}

export interface ActualizarServicioInput {
  context: SessionContext | null;
  servicioId: string;
  nombre: string;
  duracionMin: number;
  precio: string;
  orden?: number;
}

export interface ServicioIdInput {
  context: SessionContext | null;
  servicioId: string;
}

function validarDuracion(
  duracionMin: number,
  pasoAgendaMin: number
): ServicioErrorCode | null {
  if (duracionMin < 5 || duracionMin > 480) {
    return "DURACION_INVALIDA";
  }

  if (pasoAgendaMin > 0 && duracionMin % pasoAgendaMin !== 0) {
    return "DURACION_INVALIDA";
  }

  return null;
}

function parseMonto(precio: string): number | null {
  return parsePesosToCentavos(precio);
}

export async function crearServicio(
  input: CrearServicioInput,
  database: Database
): Promise<ServicioMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "servicios.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  const parsed = servicioSchema.safeParse({
    nombre: input.nombre,
    duracionMin: input.duracionMin,
    precio: input.precio,
    orden: input.orden ?? 0,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;
  const precioCentavos = parseMonto(data.precio);
  if (precioCentavos === null) {
    return { ok: false, code: "PRECIO_INVALIDO" };
  }

  const barberia = await getBarberiaById(barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const duracionError = validarDuracion(data.duracionMin, barberia.pasoAgendaMin);
  if (duracionError) {
    return { ok: false, code: duracionError };
  }

  try {
    const servicioId = await database.transaction(async (tx) => {
      const [servicio] = await tx
        .insert(servicios)
        .values({
          barberiaId: barberiaId,
          nombre: data.nombre,
          duracionMin: data.duracionMin,
          precioCentavos,
          orden: data.orden,
        })
        .returning({ id: servicios.id });

      const barberosActivos = await tx
        .select({ id: barberos.id })
        .from(barberos)
        .where(
          tenantFilter(
            barberiaId,
            barberos.barberiaId,
            and(eq(barberos.activo, true), isNull(barberos.archivedAt))
          )
        );

      if (barberosActivos.length > 0) {
        await tx
          .insert(barbero_servicios)
          .values(
            barberosActivos.map((barbero) => ({
              barberoId: barbero.id,
              servicioId: servicio.id,
            }))
          )
          .onConflictDoNothing({
            target: [barbero_servicios.barberoId, barbero_servicios.servicioId],
          });
      }

      return servicio.id;
    });

    return { ok: true, servicioId };
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function actualizarServicio(
  input: ActualizarServicioInput,
  database: Database
): Promise<ServicioMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "servicios.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  const parsed = servicioSchema.safeParse({
    nombre: input.nombre,
    duracionMin: input.duracionMin,
    precio: input.precio,
    orden: input.orden ?? 0,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  if (!servicioIdSchema.safeParse(input.servicioId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;
  const precioCentavos = parseMonto(data.precio);
  if (precioCentavos === null) {
    return { ok: false, code: "PRECIO_INVALIDO" };
  }

  const barberia = await getBarberiaById(barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const duracionError = validarDuracion(data.duracionMin, barberia.pasoAgendaMin);
  if (duracionError) {
    return { ok: false, code: duracionError };
  }

  const [updated] = await database
    .update(servicios)
    .set({
      nombre: data.nombre,
      duracionMin: data.duracionMin,
      precioCentavos,
      orden: data.orden,
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        and(eq(servicios.id, input.servicioId), isNull(servicios.archivedAt))
      )
    )
    .returning({ id: servicios.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, servicioId: updated.id };
}

export async function alternarServicioActivo(
  input: ServicioIdInput,
  database: Database
): Promise<ServicioMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "servicios.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (!servicioIdSchema.safeParse(input.servicioId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [actual] = await database
    .select({ id: servicios.id, activo: servicios.activo })
    .from(servicios)
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        and(eq(servicios.id, input.servicioId), isNull(servicios.archivedAt))
      )
    )
    .limit(1);

  if (!actual) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  await database
    .update(servicios)
    .set({ activo: !actual.activo, updatedAt: new Date().toISOString() })
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        eq(servicios.id, actual.id)
      )
    );

  return { ok: true, servicioId: actual.id };
}

export async function archivarServicio(
  input: ServicioIdInput,
  database: Database
): Promise<ServicioMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "servicios.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (!servicioIdSchema.safeParse(input.servicioId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [updated] = await database
    .update(servicios)
    .set({
      activo: false,
      archivedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        and(eq(servicios.id, input.servicioId), isNull(servicios.archivedAt))
      )
    )
    .returning({ id: servicios.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, servicioId: updated.id };
}

export async function restaurarServicio(
  input: ServicioIdInput,
  database: Database
): Promise<ServicioMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "servicios.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (!servicioIdSchema.safeParse(input.servicioId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [updated] = await database
    .update(servicios)
    .set({
      activo: true,
      archivedAt: null,
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        eq(servicios.id, input.servicioId)
      )
    )
    .returning({ id: servicios.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, servicioId: updated.id };
}
