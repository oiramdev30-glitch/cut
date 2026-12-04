import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export type TimezoneName = string;

export interface LocalDateTime {
  fecha: string;
  hora: string;
}

function assertFecha(fecha: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw new Error(`Fecha inválida: ${fecha}. Se espera YYYY-MM-DD`);
  }
}

function assertHora(hora: string): void {
  if (!/^\d{2}:\d{2}$/.test(hora)) {
    throw new Error(`Hora inválida: ${hora}. Se espera HH:mm`);
  }
}

/**
 * Convierte una fecha/hora local de una zona IANA a un instante UTC.
 * Ejemplo: localToUtc("2026-01-15", "23:30", "America/Mexico_City")
 */
export function localToUtc(
  fecha: string,
  hora: string,
  zona: TimezoneName
): Date {
  assertFecha(fecha);
  assertHora(hora);
  return fromZonedTime(`${fecha}T${hora}:00`, zona);
}

/**
 * Convierte un instante UTC a fecha/hora local en una zona IANA.
 */
export function utcToLocal(
  instante: Date,
  zona: TimezoneName
): LocalDateTime {
  const [fecha, hora] = formatInTimeZone(
    instante,
    zona,
    "yyyy-MM-dd HH:mm"
  ).split(" ");
  return { fecha, hora };
}

export function now(): Date {
  return new Date();
}

/**
 * Suma días a una fecha local "YYYY-MM-DD" usando aritmética de calendario.
 * No depende de la zona horaria porque solo opera sobre la fecha.
 */
export function addDaysToDateString(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return result.toISOString().slice(0, 10);
}
