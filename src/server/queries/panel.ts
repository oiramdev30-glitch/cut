import { and, asc, count, eq, isNull } from "drizzle-orm";

import {
  barbero_servicios,
  barberos,
  horarios_trabajo,
  servicios,
} from "../../db/schema";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";
import type { Barbero, Servicio } from "./catalog";
import { getBarberiaById } from "./barberias";
import type { Barberia } from "./barberias";

export async function listServiciosPanel(
  barberiaId: string,
  database: Database
): Promise<Servicio[]> {
  return database
    .select()
    .from(servicios)
    .where(tenantFilter(barberiaId, servicios.barberiaId))
    .orderBy(asc(servicios.archivedAt), asc(servicios.orden), asc(servicios.nombre));
}

export async function listBarberosPanel(
  barberiaId: string,
  database: Database
): Promise<Barbero[]> {
  return database
    .select()
    .from(barberos)
    .where(tenantFilter(barberiaId, barberos.barberiaId))
    .orderBy(asc(barberos.archivedAt), asc(barberos.orden), asc(barberos.nombre));
}

export interface AsignacionServicio {
  duracionMinOverride: number | null;
  precioCentavosOverride: number | null;
}

export async function listAsignacionesBarbero(
  barberiaId: string,
  barberoId: string,
  database: Database
): Promise<Record<string, AsignacionServicio>> {
  const rows = await database
    .select({
      servicioId: barbero_servicios.servicioId,
      duracionMinOverride: barbero_servicios.duracionMinOverride,
      precioCentavosOverride: barbero_servicios.precioCentavosOverride,
    })
    .from(barbero_servicios)
    .innerJoin(
      barberos,
      and(
        eq(barberos.id, barbero_servicios.barberoId),
        eq(barberos.barberiaId, barberiaId)
      )
    )
    .innerJoin(
      servicios,
      and(
        eq(servicios.id, barbero_servicios.servicioId),
        eq(servicios.barberiaId, barberiaId)
      )
    )
    .where(eq(barbero_servicios.barberoId, barberoId));

  const result: Record<string, AsignacionServicio> = {};

  for (const row of rows) {
    result[row.servicioId] = {
      duracionMinOverride: row.duracionMinOverride,
      precioCentavosOverride: row.precioCentavosOverride,
    };
  }

  return result;
}

export type HorarioPanel = typeof horarios_trabajo.$inferSelect;

export async function listHorariosBarbero(
  barberiaId: string,
  barberoId: string,
  database: Database
): Promise<HorarioPanel[]> {
  return database
    .select()
    .from(horarios_trabajo)
    .where(
      tenantFilter(
        barberiaId,
        horarios_trabajo.barberiaId,
        eq(horarios_trabajo.barberoId, barberoId)
      )
    )
    .orderBy(
      asc(horarios_trabajo.diaSemana),
      asc(horarios_trabajo.horaInicio)
    );
}

export async function listHorariosBarberia(
  barberiaId: string,
  database: Database
): Promise<HorarioPanel[]> {
  return database
    .select()
    .from(horarios_trabajo)
    .where(tenantFilter(barberiaId, horarios_trabajo.barberiaId))
    .orderBy(
      asc(horarios_trabajo.diaSemana),
      asc(horarios_trabajo.horaInicio)
    );
}

export interface PrimerosPasos {
  tieneServicios: boolean;
  tieneHorarios: boolean;
  tieneWhatsapp: boolean;
  completo: boolean;
}

export async function getPrimerosPasos(
  barberiaId: string,
  database: Database,
  barberiaExistente?: Barberia
): Promise<PrimerosPasos | null> {
  const barberia =
    barberiaExistente ?? (await getBarberiaById(barberiaId, database));
  if (!barberia) {
    return null;
  }

  const [serviciosActivos] = await database
    .select({ value: count() })
    .from(servicios)
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        and(eq(servicios.activo, true), isNull(servicios.archivedAt))
      )
    );

  const [horarios] = await database
    .select({ value: count() })
    .from(horarios_trabajo)
    .where(tenantFilter(barberiaId, horarios_trabajo.barberiaId));

  const tieneServicios = serviciosActivos.value > 0;
  const tieneHorarios = horarios.value > 0;
  const tieneWhatsapp = Boolean(barberia.telefonoWhatsapp);

  return {
    tieneServicios,
    tieneHorarios,
    tieneWhatsapp,
    completo: tieneServicios && tieneHorarios && tieneWhatsapp,
  };
}
