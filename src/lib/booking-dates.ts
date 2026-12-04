import { addDaysToDateString, utcToLocal } from "./time";

export interface DateOption {
  value: string;
  weekday: string;
  day: string;
  month: string;
  label: string;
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

function normalizeLabel(value: string): string {
  return value.replace(/\./g, "");
}

function dateAtNoonUtc(value: string): Date {
  return new Date(`${value}T12:00:00.000Z`);
}

/**
 * Genera la tira de fechas visibles. Incluye hoy y los siguientes
 * `days - 1` días, siempre a partir de la fecha local de la barbería.
 */
export function buildDateStrip(todayLocal: string, days: number): DateOption[] {
  const count = Math.max(0, Math.floor(days));

  return Array.from({ length: count }, (_, index) => {
    const value = addDaysToDateString(todayLocal, index);
    const date = dateAtNoonUtc(value);
    const weekday = normalizeLabel(weekdayFormatter.format(date));
    const day = dayFormatter.format(date);
    const month = normalizeLabel(monthFormatter.format(date));

    return {
      value,
      weekday,
      day,
      month,
      label: `${weekday} ${day} ${month}`,
    };
  });
}

export interface LocalDateTime {
  fecha: string;
  hora: string;
  label: string;
}

export function formatLocalDateTime(
  iso: string,
  timezone: string
): LocalDateTime {
  const local = utcToLocal(new Date(iso), timezone);
  const longDate = longDateFormatter.format(dateAtNoonUtc(local.fecha));

  return {
    fecha: local.fecha,
    hora: local.hora,
    label: `${longDate} a las ${local.hora}`,
  };
}
