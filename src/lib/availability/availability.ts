import { z } from "zod";

import { localToUtc, utcToLocal } from "../time";
import type { GetAvailableSlotsInput } from "./types";

const MINUTE_MS = 60_000;

function isValidCalendarDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

function addDaysToDateString(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return result.toISOString().slice(0, 10);
}

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha debe tener formato YYYY-MM-DD")
  .refine(isValidCalendarDate, "La fecha no existe en el calendario");

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora debe tener formato "HH:mm"');

const workingIntervalSchema = z
  .object({
    start: timeSchema,
    end: timeSchema,
  })
  .refine((interval) => interval.end > interval.start, {
    message: "El fin del intervalo debe ser mayor que el inicio",
    path: ["end"],
  });

const timeRangeSchema = z.object({
  start: z.date(),
  end: z.date(),
});

const inputSchema = z.object({
  date: dateSchema,
  timezone: z
    .string()
    .min(1, "La zona horaria es obligatoria")
    .refine(isValidTimezone, "La zona horaria IANA no es válida"),
  workingIntervals: z.array(workingIntervalSchema),
  blocks: z.array(timeRangeSchema),
  appointments: z.array(timeRangeSchema),
  serviceDurationMin: z
    .number()
    .positive({ message: "La duración del servicio debe ser mayor que 0" }),
  stepMin: z
    .number()
    .positive({ message: "El paso debe ser mayor que 0" })
    .default(15),
  bufferMin: z
    .number()
    .nonnegative({ message: "El buffer no puede ser negativo" })
    .default(0),
  minLeadMin: z
    .number()
    .nonnegative({ message: "La antelación mínima no puede ser negativa" })
    .default(60),
  maxAdvanceDays: z
    .number()
    .int({ message: "La anticipación máxima debe ser un número entero" })
    .nonnegative({ message: "La anticipación máxima no puede ser negativa" })
    .default(30),
  now: z.date(),
});

interface NumericRange {
  start: number;
  end: number;
}

function overlapsAny(
  start: number,
  end: number,
  ranges: NumericRange[]
): boolean {
  return ranges.some((range) => start < range.end && range.start < end);
}

/**
 * Calcula los inicios de slot disponibles para un barbero.
 *
 * Es una función pura: no accede a base de datos, reloj ni variables globales.
 * Todos los intervalos son semiabiertos [inicio, fin).
 */
export function getAvailableSlots(input: GetAvailableSlotsInput): Date[] {
  const data = inputSchema.parse(input);

  const todayLocal = utcToLocal(data.now, data.timezone).fecha;
  if (data.date < todayLocal) {
    return [];
  }

  const lastAllowedDate = addDaysToDateString(todayLocal, data.maxAdvanceDays);
  if (data.date > lastAllowedDate) {
    return [];
  }

  if (data.workingIntervals.length === 0) {
    return [];
  }

  const minStartMs = data.now.getTime() + data.minLeadMin * MINUTE_MS;
  const serviceMs = data.serviceDurationMin * MINUTE_MS;
  const bufferMs = data.bufferMin * MINUTE_MS;
  const stepMs = data.stepMin * MINUTE_MS;

  const blocks: NumericRange[] = data.blocks.map((range) => ({
    start: range.start.getTime(),
    end: range.end.getTime(),
  }));
  const appointments: NumericRange[] = data.appointments.map((range) => ({
    start: range.start.getTime(),
    end: range.end.getTime(),
  }));

  const slots = new Map<number, Date>();

  for (const interval of data.workingIntervals) {
    const intervalStartMs = localToUtc(
      data.date,
      interval.start,
      data.timezone
    ).getTime();
    const intervalEndMs = localToUtc(
      data.date,
      interval.end,
      data.timezone
    ).getTime();

    for (
      let startMs = intervalStartMs;
      startMs + serviceMs <= intervalEndMs;
      startMs += stepMs
    ) {
      if (startMs < minStartMs) {
        continue;
      }

      const occupiedEndMs = startMs + serviceMs + bufferMs;
      if (overlapsAny(startMs, occupiedEndMs, blocks)) {
        continue;
      }
      if (overlapsAny(startMs, occupiedEndMs, appointments)) {
        continue;
      }

      slots.set(startMs, new Date(startMs));
    }
  }

  return [...slots.values()].sort((a, b) => a.getTime() - b.getTime());
}
