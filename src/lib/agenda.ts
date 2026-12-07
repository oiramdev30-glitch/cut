import { addDaysToDateString } from "./time";

function dateAtNoonUtc(value: string): Date {
  return new Date(`${value}T12:00:00.000Z`);
}

function normalizeLabel(value: string): string {
  return value.replace(/\./g, "");
}

const weekdayFormatter = new Intl.DateTimeFormat("es-MX", {
  weekday: "short",
  timeZone: "UTC",
});

const dayFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  timeZone: "UTC",
});

const monthFormatter = new Intl.DateTimeFormat("es-MX", {
  month: "short",
  timeZone: "UTC",
});

const longDateFormatter = new Intl.DateTimeFormat("es-MX", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Lunes (YYYY-MM-DD) de la semana que contiene la fecha local dada.
 */
export function mondayOfWeek(date: string): string {
  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();
  const offset = (dayOfWeek + 6) % 7;
  return addDaysToDateString(date, -offset);
}

export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) =>
    addDaysToDateString(monday, index)
  );
}

export interface FechaCorta {
  weekday: string;
  day: string;
  month: string;
}

export function formatFechaCorta(fecha: string): FechaCorta {
  const date = dateAtNoonUtc(fecha);

  return {
    weekday: normalizeLabel(weekdayFormatter.format(date)),
    day: dayFormatter.format(date),
    month: normalizeLabel(monthFormatter.format(date)),
  };
}

export function formatFechaLabel(fecha: string): string {
  return longDateFormatter.format(dateAtNoonUtc(fecha));
}

export function origenLabel(origen: string | null): string {
  return origen === "manual" ? "Manual" : "En línea";
}

export type EstadoBadgeVariant =
  | "default"
  | "secondary"
  | "destructive"
  | "outline";

export function estadoBadgeVariant(
  estado: string | null
): EstadoBadgeVariant {
  switch (estado) {
    case "confirmada":
      return "default";
    case "completada":
      return "secondary";
    case "no_asistio":
      return "destructive";
    default:
      return "outline";
  }
}
