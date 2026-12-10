import { and, asc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";

import { bloqueos, citas, horarios_trabajo } from "../../db/schema";
import { addDaysToDateString, localToUtc } from "../../lib/time";
import type { TimeRange, WorkingInterval } from "../../lib/availability";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";
import { getBarberiaById } from "./barberias";
import type { Barberia } from "./barberias";

export interface DayData {
  date: string;
  timezone: string;
  dayOfWeek: number;
  workingIntervals: WorkingInterval[];
  blocks: TimeRange[];
  appointments: TimeRange[];
}

function buildWorkingIntervals(
  rows: (typeof horarios_trabajo.$inferSelect)[],
  barberoId: string
): WorkingInterval[] {
  return [
    ...new Map(
      rows
        .filter(
          (row) => row.barberoId === barberoId || row.barberoId === null
        )
        .map((row) => [
          `${row.horaInicio}-${row.horaFin}`,
          { start: row.horaInicio, end: row.horaFin },
        ])
    ).values(),
  ];
}

function buildRanges(
  rows: { inicio: string; fin: string }[]
): TimeRange[] {
  return rows.map((row) => ({
    start: new Date(row.inicio),
    end: new Date(row.fin),
  }));
}

export async function getDaysDataForBarbers(
  barberia: Barberia,
  barberoIds: string[],
  date: string,
  database: Database
): Promise<Map<string, DayData>> {
  if (barberoIds.length === 0) {
    return new Map();
  }

  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();
  const nextDate = addDaysToDateString(date, 1);
  const dayStart = localToUtc(date, "00:00", barberia.timezone).toISOString();
  const dayEnd = localToUtc(nextDate, "00:00", barberia.timezone).toISOString();

  const [horarios, bloqueosRows, citasRows] = await Promise.all([
    database
      .select()
      .from(horarios_trabajo)
      .where(
        tenantFilter(
          barberia.id,
          horarios_trabajo.barberiaId,
          and(
            eq(horarios_trabajo.diaSemana, dayOfWeek),
            or(
              inArray(horarios_trabajo.barberoId, barberoIds),
              isNull(horarios_trabajo.barberoId)
            )
          )
        )
      )
      .orderBy(asc(horarios_trabajo.horaInicio)),
    database
      .select()
      .from(bloqueos)
      .where(
        tenantFilter(
          barberia.id,
          bloqueos.barberiaId,
          and(
            or(
              inArray(bloqueos.barberoId, barberoIds),
              isNull(bloqueos.barberoId)
            ),
            lt(bloqueos.inicio, dayEnd),
            gt(bloqueos.fin, dayStart)
          )
        )
      )
      .orderBy(asc(bloqueos.inicio)),
    database
      .select()
      .from(citas)
      .where(
        tenantFilter(
          barberia.id,
          citas.barberiaId,
          and(
            inArray(citas.barberoId, barberoIds),
            inArray(citas.estado, ["confirmada", "completada"]),
            lt(citas.inicio, dayEnd),
            gt(citas.fin, dayStart)
          )
        )
      )
      .orderBy(asc(citas.inicio)),
  ]);

  return new Map(
    barberoIds.map((barberoId) => [
      barberoId,
      {
        date,
        timezone: barberia.timezone,
        dayOfWeek,
        workingIntervals: buildWorkingIntervals(horarios, barberoId),
        blocks: buildRanges(
          bloqueosRows.filter(
            (row) =>
              row.barberoId === barberoId || row.barberoId === null
          )
        ),
        appointments: buildRanges(
          citasRows.filter((row) => row.barberoId === barberoId)
        ),
      },
    ])
  );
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

  const days = await getDaysDataForBarbers(
    barberia,
    [barberoId],
    date,
    database
  );

  return days.get(barberoId) ?? null;
}
