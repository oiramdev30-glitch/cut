import { addDaysToDateString, localToUtc } from "./time";

export type AvisoTipo = "info" | "importante";

export interface AvisoVigencia {
  activo: boolean;
  inicioAt: string | null;
  finAt: string | null;
}

export function avisoVigente(
  aviso: AvisoVigencia,
  now: Date
): boolean {
  if (!aviso.activo) {
    return false;
  }

  const instante = now.getTime();
  if (aviso.inicioAt !== null && new Date(aviso.inicioAt).getTime() > instante) {
    return false;
  }

  if (aviso.finAt !== null && new Date(aviso.finAt).getTime() < instante) {
    return false;
  }

  return true;
}

export type RangoAvisoResult =
  | { ok: true; inicioAt: string | null; finAt: string | null }
  | { ok: false; code: "FECHAS_INVALIDAS" };

/**
 * Convierte fechas locales (YYYY-MM-DD) al rango UTC que cubre esos días
 * completos en la zona horaria de la barbería. El fin incluye el día
 * completo hasta las 23:59:59.999 locales.
 */
export function rangoAvisoLocal(input: {
  inicioFecha?: string | null;
  finFecha?: string | null;
  timezone: string;
}): RangoAvisoResult {
  const inicioFecha = input.inicioFecha?.trim() || null;
  const finFecha = input.finFecha?.trim() || null;

  if (inicioFecha && finFecha && finFecha < inicioFecha) {
    return { ok: false, code: "FECHAS_INVALIDAS" };
  }

  const inicio = inicioFecha
    ? localToUtc(inicioFecha, "00:00", input.timezone)
    : null;
  const fin = finFecha
    ? new Date(
        localToUtc(
          addDaysToDateString(finFecha, 1),
          "00:00",
          input.timezone
        ).getTime() - 1
      )
    : null;

  if (inicio && fin && fin.getTime() <= inicio.getTime()) {
    return { ok: false, code: "FECHAS_INVALIDAS" };
  }

  return {
    ok: true,
    inicioAt: inicio ? inicio.toISOString() : null,
    finAt: fin ? fin.toISOString() : null,
  };
}
