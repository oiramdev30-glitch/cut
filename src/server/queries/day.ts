import { and, asc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";

import { bloqueos, citas, horarios_trabajo } from "../../db/schema";
import { addDaysToDateString, localToUtc } from "../../lib/time";
import type { TimeRange, WorkingInterval } from "../../lib/availability";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";
import { getBarberiaById } from "./barberias";

export interface DayData {
  date: string;
  timezone: string;
  dayOfWeek: number;
  workingIntervals: WorkingInterval[];
  blocks: TimeRange[];
  appointments: TimeRange[];
}

export async function getDayData(
  barberiaId: string,
  barberoId: string,
  date: string,
  database: Database
): Promise<DayData | null> {
  const barberia = await getBarberiaById(barberiaId, database);
  if (!barberia) {
    return null;
  }

  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();
  const nextDate = addDaysToDateString(date, 1);
  const dayStart = localToUtc(date, "00:00", barberia.timezone).toISOString();
  const dayEnd = localToUtc(nextDate, "00:00", barberia.timezone).toISOString();

  const horarios = await database
    .select()
    .from(horarios_trabajo)
    .where(
      tenantFilter(
        barberiaId,
        horarios_trabajo.barberiaId,
        and(
          eq(horarios_trabajo.diaSemana, dayOfWeek),
          or(
            eq(horarios_trabajo.barberoId, barberoId),
            isNull(horarios_trabajo.barberoId)
          )
        )
      )
    )
    .orderBy(asc(horarios_trabajo.horaInicio));

  const workingIntervals = [
    ...new Map(
      horarios.map((row) => [
        `${row.horaInicio}-${row.horaFin}`,
        { start: row.horaInicio, end: row.horaFin },
      ])
    ).values(),
  ];

  const bloqueosRows = await database
    .select()
    .from(bloqueos)
    .where(
      tenantFilter(
        barberiaId,
        bloqueos.barberiaId,
        and(
          or(eq(bloqueos.barberoId, barberoId), isNull(bloqueos.barberoId)),
          lt(bloqueos.inicio, dayEnd),
          gt(bloqueos.fin, dayStart)
        )
      )
    );

  const citasRows = await database
    .select()
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        and(
          eq(citas.barberoId, barberoId),
          inArray(citas.estado, ["confirmada", "completada"]),
          lt(citas.inicio, dayEnd),
          gt(citas.fin, dayStart)
        )
      )
    );

  return {
    date,
    timezone: barberia.timezone,
    dayOfWeek,
    workingIntervals,
    blocks: bloqueosRows.map((row) => ({
      start: new Date(row.inicio),
      end: new Date(row.fin),
    })),
    appointments: citasRows.map((row) => ({
      start: new Date(row.inicio),
      end: new Date(row.fin),
    })),
  };
}
