import { z } from "zod";

export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const dateSchema = z
  .string()
  .refine(isValidCalendarDate, "Fecha local inválida (YYYY-MM-DD)");

export const uuidSchema = z.string().uuid("UUID inválido");

export const isoUtcSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value)) {
    return false;
  }
  return !Number.isNaN(new Date(value).getTime());
}, "Se espera una fecha ISO UTC terminada en Z");

export const timezoneSchema = z
  .string()
  .min(1, "La zona horaria es obligatoria")
  .refine((timezone) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, "La zona horaria IANA no es válida");
