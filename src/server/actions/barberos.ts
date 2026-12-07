import { and, count, eq, gte, inArray, isNull } from "drizzle-orm";
import { z } from "zod";

import {
  barbero_servicios,
  barberos,
  citas,
  horarios_trabajo,
  servicios,
} from "../../db/schema";
import { resolverParametrosBarbero } from "../../lib/availability";
import { parseHora } from "../../lib/schedule";
import { now as currentTime } from "../../lib/time";
import type { Database } from "../db";
import { requireDueno } from "../panel-context";
import { puede } from "../permissions";
import { getBarberiaById } from "../queries/barberias";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import type {
  AsignarServiciosResult,
  BarberoErrorCode,
  BarberoMutationResult,
  PerfilBarberoResult,
} from "./types";

const barberoSchema = z.object({
  nombre: z.string().trim().min(1).max(60),
  orden: z.number().int().min(0).max(9999),
});

const bufferMinSchema = z.number().int().min(0).max(60).nullable();
const pasoAgendaMinSchema = z
  .union([z.literal(15), z.literal(30)])
  .nullable();

const barberoIdSchema = z.string().uuid();

const asignacionSchema = z.object({
  servicioId: z.string().uuid(),
  duracionMinOverride: z.number().int().nullable().optional(),
  precioCentavosOverride: z.number().int().nullable().optional(),
});

const asignacionesSchema = z.array(asignacionSchema);

export interface ActualizarPerfilBarberoInput {
  context: SessionContext | null;
  nombre: string;
}

export interface CrearBarberoInput {
  context: SessionContext | null;
  nombre: string;
  orden?: number;
  bufferMin?: number | null;
  pasoAgendaMin?: number | null;
}

export interface ActualizarBarberoInput {
  context: SessionContext | null;
  barberoId: string;
  nombre: string;
  orden?: number;
  bufferMin?: number | null;
  pasoAgendaMin?: number | null;
}

export interface BarberoIdInput {
  context: SessionContext | null;
  barberoId: string;
  now?: Date;
}

export interface AsignarServiciosInput {
  context: SessionContext | null;
  barberoId: string;
  servicios: {
    servicioId: string;
    duracionMinOverride?: number | null;
    precioCentavosOverride?: number | null;
  }[];
}

async function contarCitasFuturas(
  barberiaId: string,
  barberoId: string,
  now: Date,
  database: Database
): Promise<number> {
  const [row] = await database
    .select({ value: count() })
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        and(
          eq(citas.barberoId, barberoId),
          eq(citas.estado, "confirmada"),
          gte(citas.inicio, now.toISOString())
        )
      )
    );

  return row.value;
}

async function contarBarberosActivos(
  barberiaId: string,
  database: Database
): Promise<number> {
  const [row] = await database
    .select({ value: count() })
    .from(barberos)
    .where(
      tenantFilter(
        barberiaId,
        barberos.barberiaId,
        and(eq(barberos.activo, true), isNull(barberos.archivedAt))
      )
    );

  return row.value;
}

async function validarBaja(
  barberiaId: string,
  barberoId: string,
  activo: boolean,
  now: Date,
  database: Database
): Promise<
  | { ok: true }
  | { ok: false; code: BarberoErrorCode; count?: number }
> {
  const futuras = await contarCitasFuturas(
    barberiaId,
    barberoId,
    now,
    database
  );

  if (futuras > 0) {
    return { ok: false, code: "TIENE_CITAS_FUTURAS", count: futuras };
  }

  if (activo) {
    const activos = await contarBarberosActivos(barberiaId, database);
    if (activos <= 1) {
      return { ok: false, code: "ULTIMO_BARBERO" };
    }
  }

  return { ok: true };
}

export async function crearBarbero(
  input: CrearBarberoInput,
  database: Database
): Promise<BarberoMutationResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  const parsed = barberoSchema.safeParse({
    nombre: input.nombre,
    orden: input.orden ?? 0,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const buffer = bufferMinSchema.safeParse(input.bufferMin ?? null);
  if (!buffer.success) {
    return { ok: false, code: "BUFFER_INVALIDO" };
  }

  const paso = pasoAgendaMinSchema.safeParse(input.pasoAgendaMin ?? null);
  if (!paso.success) {
    return { ok: false, code: "PASO_INVALIDO" };
  }

  const [barbero] = await database
    .insert(barberos)
    .values({
      barberiaId: access.barberiaId,
      nombre: parsed.data.nombre,
      orden: parsed.data.orden,
      bufferMin: buffer.data,
      pasoAgendaMin: paso.data,
    })
    .returning({ id: barberos.id });

  return { ok: true, barberoId: barbero.id };
}

export async function actualizarBarbero(
  input: ActualizarBarberoInput,
  database: Database
): Promise<BarberoMutationResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  const parsed = barberoSchema.safeParse({
    nombre: input.nombre,
    orden: input.orden ?? 0,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  if (!barberoIdSchema.safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const buffer = bufferMinSchema.safeParse(input.bufferMin ?? null);
  if (!buffer.success) {
    return { ok: false, code: "BUFFER_INVALIDO" };
  }

  const paso = pasoAgendaMinSchema.safeParse(input.pasoAgendaMin ?? null);
  if (!paso.success) {
    return { ok: false, code: "PASO_INVALIDO" };
  }

  const barberia = await getBarberiaById(access.barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const [updated] = await database
    .update(barberos)
    .set({
      nombre: parsed.data.nombre,
      orden: parsed.data.orden,
      bufferMin: buffer.data,
      pasoAgendaMin: paso.data,
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        and(eq(barberos.id, input.barberoId), isNull(barberos.archivedAt))
      )
    )
    .returning({ id: barberos.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const parametros = resolverParametrosBarbero(barberia, {
    bufferMin: buffer.data,
    pasoAgendaMin: paso.data,
  });

  const horarios = await database
    .select({
      horaInicio: horarios_trabajo.horaInicio,
      horaFin: horarios_trabajo.horaFin,
    })
    .from(horarios_trabajo)
    .where(
      tenantFilter(
        access.barberiaId,
        horarios_trabajo.barberiaId,
        eq(horarios_trabajo.barberoId, updated.id)
      )
    );

  const horariosDesalineados = horarios.filter((horario) => {
    const inicio = parseHora(horario.horaInicio);
    const fin = parseHora(horario.horaFin);

    return (
      inicio === null ||
      fin === null ||
      inicio % parametros.pasoMin !== 0 ||
      fin % parametros.pasoMin !== 0
    );
  }).length;

  return {
    ok: true,
    barberoId: updated.id,
    horariosDesalineados,
  };
}

const perfilNombreSchema = z.string().trim().min(1).max(60);

export async function actualizarPerfilBarbero(
  input: ActualizarPerfilBarberoInput,
  database: Database
): Promise<PerfilBarberoResult> {
  const context = input.context;

  if (
    !context ||
    context.barberoId === null ||
    !puede(context, "perfil.editar", {
      barberiaId: context.membresia.barberiaId,
      barberoId: context.barberoId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const parsed = perfilNombreSchema.safeParse(input.nombre);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [updated] = await database
    .update(barberos)
    .set({ nombre: parsed.data, updatedAt: new Date().toISOString() })
    .where(
      tenantFilter(
        context.membresia.barberiaId,
        barberos.barberiaId,
        and(
          eq(barberos.id, context.barberoId),
          isNull(barberos.archivedAt)
        )
      )
    )
    .returning({ id: barberos.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, barberoId: updated.id, horariosDesalineados: 0 };
}

export async function alternarBarberoActivo(
  input: BarberoIdInput,
  database: Database
): Promise<BarberoMutationResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  if (!barberoIdSchema.safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [actual] = await database
    .select({ id: barberos.id, activo: barberos.activo })
    .from(barberos)
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        and(eq(barberos.id, input.barberoId), isNull(barberos.archivedAt))
      )
    )
    .limit(1);

  if (!actual) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (actual.activo) {
    const guard = await validarBaja(
      access.barberiaId,
      actual.id,
      actual.activo,
      input.now ?? currentTime(),
      database
    );
    if (!guard.ok) {
      return guard;
    }
  }

  await database
    .update(barberos)
    .set({ activo: !actual.activo, updatedAt: new Date().toISOString() })
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        eq(barberos.id, actual.id)
      )
    );

  return { ok: true, barberoId: actual.id };
}

export async function archivarBarbero(
  input: BarberoIdInput,
  database: Database
): Promise<BarberoMutationResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  if (!barberoIdSchema.safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [actual] = await database
    .select({ id: barberos.id, activo: barberos.activo })
    .from(barberos)
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        and(eq(barberos.id, input.barberoId), isNull(barberos.archivedAt))
      )
    )
    .limit(1);

  if (!actual) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const guard = await validarBaja(
    access.barberiaId,
    actual.id,
    actual.activo,
    input.now ?? currentTime(),
    database
  );
  if (!guard.ok) {
    return guard;
  }

  const [updated] = await database
    .update(barberos)
    .set({
      activo: false,
      archivedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        eq(barberos.id, actual.id)
      )
    )
    .returning({ id: barberos.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, barberoId: updated.id };
}

export async function restaurarBarbero(
  input: BarberoIdInput,
  database: Database
): Promise<BarberoMutationResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  if (!barberoIdSchema.safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [updated] = await database
    .update(barberos)
    .set({
      activo: true,
      archivedAt: null,
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        eq(barberos.id, input.barberoId)
      )
    )
    .returning({ id: barberos.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, barberoId: updated.id };
}

export async function asignarServiciosBarbero(
  input: AsignarServiciosInput,
  database: Database
): Promise<AsignarServiciosResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  if (!barberoIdSchema.safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const parsed = asignacionesSchema.safeParse(input.servicios);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const barberia = await getBarberiaById(access.barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const [barbero] = await database
    .select({ id: barberos.id })
    .from(barberos)
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        and(eq(barberos.id, input.barberoId), isNull(barberos.archivedAt))
      )
    )
    .limit(1);

  if (!barbero) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const asignaciones = parsed.data;
  const ids = asignaciones.map((asignacion) => asignacion.servicioId);
  const unicos = new Set(ids);

  if (unicos.size !== ids.length) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  if (ids.length > 0) {
    const existentes = await database
      .select({ id: servicios.id })
      .from(servicios)
      .where(
        tenantFilter(
          access.barberiaId,
          servicios.barberiaId,
          and(
            inArray(servicios.id, ids),
            eq(servicios.activo, true),
            isNull(servicios.archivedAt)
          )
        )
      );

    if (existentes.length !== ids.length) {
      return { ok: false, code: "SERVICIO_INVALIDO" };
    }
  }

  for (const asignacion of asignaciones) {
    const duracion = asignacion.duracionMinOverride;
    if (duracion !== null && duracion !== undefined) {
      if (
        duracion < 5 ||
        duracion > 480 ||
        (barberia.pasoAgendaMin > 0 &&
          duracion % barberia.pasoAgendaMin !== 0)
      ) {
        return { ok: false, code: "DURACION_INVALIDA" };
      }
    }

    const precio = asignacion.precioCentavosOverride;
    if (precio !== null && precio !== undefined && precio < 0) {
      return { ok: false, code: "PRECIO_INVALIDO" };
    }
  }

  try {
    await database.transaction(async (tx) => {
      await tx
        .delete(barbero_servicios)
        .where(eq(barbero_servicios.barberoId, barbero.id));

      if (asignaciones.length > 0) {
        await tx.insert(barbero_servicios).values(
          asignaciones.map((asignacion) => ({
            barberoId: barbero.id,
            servicioId: asignacion.servicioId,
            duracionMinOverride: asignacion.duracionMinOverride ?? null,
            precioCentavosOverride: asignacion.precioCentavosOverride ?? null,
          }))
        );
      }
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }

  return { ok: true };
}
