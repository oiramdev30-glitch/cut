export interface ParametrosBarberia {
  bufferMin: number;
  pasoAgendaMin: number;
}

export interface ParametrosBarbero {
  bufferMin: number | null;
  pasoAgendaMin: number | null;
}

export interface ParametrosResueltos {
  bufferMin: number;
  pasoMin: number;
}

/**
 * Resuelve el buffer y el paso de agenda efectivos de un barbero.
 *
 * Si el barbero define su propio valor se usa ese; si es nulo se cae al valor
 * de la barbería. Es una función pura y estructural: acepta las filas de
 * `barberias` y `barberos` directamente.
 */
export function resolverParametrosBarbero(
  barberia: ParametrosBarberia,
  barbero: ParametrosBarbero | null
): ParametrosResueltos {
  return {
    bufferMin: barbero?.bufferMin ?? barberia.bufferMin,
    pasoMin: barbero?.pasoAgendaMin ?? barberia.pasoAgendaMin,
  };
}
