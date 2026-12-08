import { and, asc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";

import {
  barberos,
  bloqueos,
  cita_servicios,
  citas,
  clientes,
} from "../../db/schema";
import { mondayOfWeek, weekDates } from "../../lib/agenda";
import { addDaysToDateString, localToUtc } from "../../lib/time";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";
import { getBarberiaById } from "./barberias";
import type { Barberia } from "./barberias";

export interface AgendaServicio {
  nombre: string;
  duracionMin: number;
  precioCentavos: number;
}

export interface AgendaCita {
  id: string;
  inicio: string;
  fin: string;
  estado: string | null;
  origen: string | null;
  notas: string | null;
  totalCentavos: number | null;
  barberoId: string | null;
  barberoNombre: string | null;
  clienteId: string | null;
  clienteNombre: string | null;
  clienteTelefono: string | null;
  servicios: AgendaServicio[];
}

export interface AgendaBloqueo {
  id: string;
  barberoId: string | null;
  barberoNombre: string | null;
  inicio: string;
  fin: string;
  motivo: string | null;
}

export interface AgendaDia {
  date: string;
  timezone: string;
  citas: AgendaCita[];
  bloqueos: AgendaBloqueo[];
}

export interface AgendaSemana {
  fechaInicio: string;
  timezone: string;
  dias: AgendaDia[];
}

export interface GetAgendaDiaInput {
  barberiaId: string;
  date: string;
  barberoId?: string;
}

export interface GetAgendaSemanaInput {
  barberiaId: string;
  fechaInicio: string;
  barberoId?: string;
}

export interface CitaAfectada {
  id: string;
  inicio: string;
  fin: string;
  clienteNombre: string | null;
  barberoNombre: string | null;
}

async function barberoPertenece(
  barberiaId: string,
  barberoId: string,
  database: Database
): Promise<boolean> {
  const [row] = await database
    .select({ id: barberos.id })
    .from(barberos)
    .where(
      tenantFilter(
        barberiaId,
        barberos.barberiaId,
        eq(barberos.id, barberoId)
      )
    )
    .limit(1);

  return Boolean(row);
}

export async function getAgendaDia(
  input: GetAgendaDiaInput,
  database: Database
): Promise<AgendaDia | null> {
  const barberia = await getBarberiaById(input.barberiaId, database);
  if (!barberia) {
    return null;
  }

  if (
    input.barberoId &&
    !(await barberoPertenece(input.barberiaId, input.barberoId, database))
  ) {
    return null;
  }

  return buildAgendaDia(input, barberia, database);
}

async function buildAgendaDia(
  input: GetAgendaDiaInput,
  barberia: Barberia,
  database: Database
): Promise<AgendaDia> {
  const dayStart = localToUtc(
    input.date,
    "00:00",
    barberia.timezone
  ).toISOString();
  const dayEnd = localToUtc(
    addDaysToDateString(input.date, 1),
    "00:00",
    barberia.timezone
  ).toISOString();

  const citaConditions = [
    tenantFilter(input.barberiaId, citas.barberiaId),
    lt(citas.inicio, dayEnd),
    gt(citas.fin, dayStart),
  ];

  if (input.barberoId) {
    citaConditions.push(eq(citas.barberoId, input.barberoId));
  }

  const citaRows = await database
    .select({
      id: citas.id,
      inicio: citas.inicio,
      fin: citas.fin,
      estado: citas.estado,
      origen: citas.origen,
      notas: citas.notas,
      totalCentavos: citas.totalCentavos,
      barberoId: citas.barberoId,
      barberoNombre: barberos.nombre,
      clienteId: citas.clienteId,
      clienteNombre: clientes.nombre,
      clienteTelefono: clientes.telefonoE164,
    })
    .from(citas)
    .leftJoin(
      barberos,
      and(
        eq(barberos.id, citas.barberoId),
        eq(barberos.barberiaId, citas.barberiaId)
      )
    )
    .leftJoin(
      clientes,
      and(
        eq(clientes.id, citas.clienteId),
        eq(clientes.barberiaId, citas.barberiaId)
      )
    )
    .where(and(...citaConditions))
    .orderBy(asc(citas.inicio), asc(citas.id));

  const citaIds = citaRows.map((row) => row.id);

  const servicioRows =
    citaIds.length > 0
      ? await database
          .select({
            citaId: cita_servicios.citaId,
            nombre: cita_servicios.nombre,
            duracionMin: cita_servicios.duracionMin,
            precioCentavos: cita_servicios.precioCentavos,
          })
          .from(cita_servicios)
          .where(inArray(cita_servicios.citaId, citaIds))
          .orderBy(asc(cita_servicios.id))
      : [];

  const serviciosPorCita = new Map<string, AgendaServicio[]>();

  for (const servicio of servicioRows) {
    const actuales = serviciosPorCita.get(servicio.citaId) ?? [];
    actuales.push({
      nombre: servicio.nombre,
      duracionMin: servicio.duracionMin,
      precioCentavos: servicio.precioCentavos,
    });
    serviciosPorCita.set(servicio.citaId, actuales);
  }

  const bloqueoConditions = [
    tenantFilter(input.barberiaId, bloqueos.barberiaId),
    lt(bloqueos.inicio, dayEnd),
    gt(bloqueos.fin, dayStart),
  ];

  if (input.barberoId) {
    const filtroBarbero = or(
      isNull(bloqueos.barberoId),
      eq(bloqueos.barberoId, input.barberoId)
    );
    if (filtroBarbero) {
      bloqueoConditions.push(filtroBarbero);
    }
  }

  const bloqueoRows = await database
    .select({
      id: bloqueos.id,
      barberoId: bloqueos.barberoId,
      barberoNombre: barberos.nombre,
      inicio: bloqueos.inicio,
      fin: bloqueos.fin,
      motivo: bloqueos.motivo,
    })
    .from(bloqueos)
    .leftJoin(
      barberos,
      and(
        eq(barberos.id, bloqueos.barberoId),
        eq(barberos.barberiaId, bloqueos.barberiaId)
      )
    )
    .where(and(...bloqueoConditions))
    .orderBy(asc(bloqueos.inicio), asc(bloqueos.id));

  return {
    date: input.date,
    timezone: barberia.timezone,
    citas: citaRows.map((row) => ({
      ...row,
      servicios: serviciosPorCita.get(row.id) ?? [],
    })),
    bloqueos: bloqueoRows,
  };
}

export async function getAgendaSemana(
  input: GetAgendaSemanaInput,
  database: Database
): Promise<AgendaSemana | null> {
  const fechaInicio = mondayOfWeek(input.fechaInicio);

  const barberia = await getBarberiaById(input.barberiaId, database);
  if (!barberia) {
    return null;
  }

  if (
    input.barberoId &&
    !(await barberoPertenece(input.barberiaId, input.barberoId, database))
  ) {
    return null;
  }

  const dias: AgendaDia[] = [];

  for (const date of weekDates(fechaInicio)) {
    dias.push(
      await buildAgendaDia(
        {
          barberiaId: input.barberiaId,
          date,
          barberoId: input.barberoId,
        },
        barberia,
        database
      )
    );
  }

  return {
    fechaInicio,
    timezone: barberia.timezone,
    dias,
  };
}

export async function listBloqueosProximos(
  barberiaId: string,
  now: Date,
  database: Database
): Promise<AgendaBloqueo[]> {
  return database
    .select({
      id: bloqueos.id,
      barberoId: bloqueos.barberoId,
      barberoNombre: barberos.nombre,
      inicio: bloqueos.inicio,
      fin: bloqueos.fin,
      motivo: bloqueos.motivo,
    })
    .from(bloqueos)
    .leftJoin(
      barberos,
      and(
        eq(barberos.id, bloqueos.barberoId),
        eq(barberos.barberiaId, bloqueos.barberiaId)
      )
    )
    .where(
      tenantFilter(
        barberiaId,
        bloqueos.barberiaId,
        gt(bloqueos.fin, now.toISOString())
      )
    )
    .orderBy(asc(bloqueos.inicio), asc(bloqueos.id));
}

export async function listCitasAfectadas(
  barberiaId: string,
  inicio: string,
  fin: string,
  barberoId: string | null,
  database: Database
): Promise<CitaAfectada[]> {
  const conditions = [
    tenantFilter(barberiaId, citas.barberiaId),
    eq(citas.estado, "confirmada"),
    lt(citas.inicio, fin),
    gt(citas.fin, inicio),
  ];

  if (barberoId) {
    conditions.push(eq(citas.barberoId, barberoId));
  }

  return database
    .select({
      id: citas.id,
      inicio: citas.inicio,
      fin: citas.fin,
      clienteNombre: clientes.nombre,
      barberoNombre: barberos.nombre,
    })
    .from(citas)
    .leftJoin(
      clientes,
      and(
        eq(clientes.id, citas.clienteId),
        eq(clientes.barberiaId, citas.barberiaId)
      )
    )
    .leftJoin(
      barberos,
      and(
        eq(barberos.id, citas.barberoId),
        eq(barberos.barberiaId, citas.barberiaId)
      )
    )
    .where(and(...conditions))
    .orderBy(asc(citas.inicio), asc(citas.id));
}
