export interface Intervalo {
  inicio: string;
  fin: string;
}

export type HorarioValidationCode =
  | "HORA_INVALIDA"
  | "INTERVALO_INVALIDO"
  | "TRASLAPE"
  | "NO_ALINEADO";

export type HorarioValidation =
  | { ok: true; intervalos: Intervalo[] }
  | { ok: false; code: HorarioValidationCode };

export const DIAS_SEMANA = [
  { dia: 1, nombre: "Lunes", corto: "Lun" },
  { dia: 2, nombre: "Martes", corto: "Mar" },
  { dia: 3, nombre: "Miércoles", corto: "Mié" },
  { dia: 4, nombre: "Jueves", corto: "Jue" },
  { dia: 5, nombre: "Viernes", corto: "Vie" },
  { dia: 6, nombre: "Sábado", corto: "Sáb" },
  { dia: 0, nombre: "Domingo", corto: "Dom" },
] as const;

const HORA_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseHora(value: string): number | null {
  const match = HORA_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutosAHora(minutes: number): string {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const horas = Math.floor(normalized / 60);
  const minutos = normalized % 60;
  return `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`;
}

/**
 * Valida y ordena los intervalos de un día.
 *
 * - Formato HH:mm de 00:00 a 23:59.
 * - Fin estrictamente mayor que inicio (sin cruzar medianoche).
 * - Inicio y fin alineados al paso de agenda de la barbería.
 * - Sin traslapes entre intervalos del mismo día.
 */
export function validarIntervalos(
  intervalos: Intervalo[],
  pasoAgendaMin: number
): HorarioValidation {
  const normalizados: { inicio: number; fin: number; raw: Intervalo }[] = [];

  for (const intervalo of intervalos) {
    const inicio = parseHora(intervalo.inicio);
    const fin = parseHora(intervalo.fin);

    if (inicio === null || fin === null) {
      return { ok: false, code: "HORA_INVALIDA" };
    }

    if (fin <= inicio) {
      return { ok: false, code: "INTERVALO_INVALIDO" };
    }

    if (
      pasoAgendaMin > 0 &&
      (inicio % pasoAgendaMin !== 0 || fin % pasoAgendaMin !== 0)
    ) {
      return { ok: false, code: "NO_ALINEADO" };
    }

    normalizados.push({
      inicio,
      fin,
      raw: { inicio: minutosAHora(inicio), fin: minutosAHora(fin) },
    });
  }

  normalizados.sort(
    (a, b) => a.inicio - b.inicio || a.fin - b.fin
  );

  for (let index = 1; index < normalizados.length; index += 1) {
    if (normalizados[index].inicio < normalizados[index - 1].fin) {
      return { ok: false, code: "TRASLAPE" };
    }
  }

  return {
    ok: true,
    intervalos: normalizados.map((item) => item.raw),
  };
}

export function minutosDesdeHora(hora: string): number | null {
  return parseHora(hora);
}
