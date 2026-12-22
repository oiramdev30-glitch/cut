import { minutosAHora, parseHora } from "./schedule";
import { addDaysToDateString, utcToLocal } from "./time";

const FECHA_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Valida una fecha "YYYY-MM-DD" como fecha de calendario real.
 * No usa la zona del navegador: comprueba el ida y vuelta en UTC.
 */
export function esFechaValida(fecha: string): boolean {
  const match = FECHA_PATTERN.exec(fecha);
  if (!match) {
    return false;
  }

  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const resultado = new Date(Date.UTC(anio, mes - 1, dia));

  return (
    resultado.getUTCFullYear() === anio &&
    resultado.getUTCMonth() === mes - 1 &&
    resultado.getUTCDate() === dia
  );
}

/**
 * Convierte "YYYY-MM-DD" a un Date al mediodía UTC. Es determinista en
 * cualquier zona del navegador (mismo patrón que `src/lib/agenda.ts`): el
 * calendario recibe fechas sin ambigüedad de día.
 */
export function fechaTextoAFechaUtc(fecha: string): Date {
  return new Date(`${fecha}T12:00:00.000Z`);
}

/** Inverso de `fechaTextoAFechaUtc` usando los componentes UTC del Date. */
export function fechaUtcATexto(fecha: Date): string {
  const anio = fecha.getUTCFullYear();
  const mes = String(fecha.getUTCMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getUTCDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

/**
 * "Hoy" como "YYYY-MM-DD" en la zona indicada, calculado desde un instante
 * UTC con `src/lib/time.ts`. Nunca usa la fecha local del navegador.
 */
export function hoyEnZonaHoraria(instante: Date, zona: string): string {
  return utcToLocal(instante, zona).fecha;
}

/**
 * Fechas inclusivas entre `desde` y `hasta` (ambas "YYYY-MM-DD").
 * Devuelve [] si algún extremo es inválido o si `hasta` va antes que `desde`.
 * El tope de seguridad evita generar rangos absurdos por error.
 */
export function rangoFechas(desde: string, hasta: string): string[] {
  if (!esFechaValida(desde) || !esFechaValida(hasta) || hasta < desde) {
    return [];
  }

  const fechas: string[] = [];
  let actual = desde;
  while (actual <= hasta && fechas.length < 366 * 5) {
    fechas.push(actual);
    actual = addDaysToDateString(actual, 1);
  }
  return fechas;
}

/** `true` si `fecha` está dentro de los límites inclusivos dados. */
export function esFechaEnRango(
  fecha: string,
  desde?: string | null,
  hasta?: string | null,
): boolean {
  if (!esFechaValida(fecha)) {
    return false;
  }
  if (desde && esFechaValida(desde) && fecha < desde) {
    return false;
  }
  if (hasta && esFechaValida(hasta) && fecha > hasta) {
    return false;
  }
  return true;
}

export interface OpcionesHorasPorPaso {
  /** Primera hora ofrecida ("HH:mm", por defecto "00:00"). */
  desde?: string;
  /** Última hora ofrecida, inclusiva ("HH:mm", por defecto "23:59"). */
  hasta?: string;
}

/**
 * Horas "HH:mm" alineadas al paso de agenda (desde medianoche), dentro del
 * rango inclusivo [desde, hasta]. Un paso inválido o un rango vacío
 * devuelve [].
 */
export function generarHorasPorPaso(
  pasoMin: number,
  opciones: OpcionesHorasPorPaso = {},
): string[] {
  if (!Number.isInteger(pasoMin) || pasoMin <= 0 || pasoMin > 1440) {
    return [];
  }

  const desdeMin = parseHora(opciones.desde ?? "00:00");
  const hastaMin = parseHora(opciones.hasta ?? "23:59");
  if (desdeMin === null || hastaMin === null || hastaMin < desdeMin) {
    return [];
  }

  const horas: string[] = [];
  for (let minutos = 0; minutos < 1440; minutos += pasoMin) {
    if (minutos >= desdeMin && minutos <= hastaMin) {
      horas.push(minutosAHora(minutos));
    }
  }
  return horas;
}
