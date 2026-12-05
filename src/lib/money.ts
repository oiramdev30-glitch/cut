const PESOS_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

/**
 * Convierte un monto en pesos escrito por el usuario a centavos enteros.
 *
 * Acepta "150", "150.5" y "150.50". Rechaza negativos, ceros con signo,
 * separadores de miles y más de dos decimales.
 */
export function parsePesosToCentavos(input: string): number | null {
  const value = input.trim();
  if (!value) {
    return null;
  }

  const match = PESOS_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const pesos = Number(match[1]);
  if (!Number.isSafeInteger(pesos)) {
    return null;
  }

  const decimales = (match[2] ?? "").padEnd(2, "0");
  const centavos = Number(decimales);
  const total = pesos * 100 + centavos;

  return Number.isSafeInteger(total) ? total : null;
}

/**
 * Convierte centavos a un texto editable en pesos, sin decimales innecesarios.
 */
export function centavosToPesosInput(centavos: number): string {
  if (!Number.isFinite(centavos) || centavos < 0) {
    return "0";
  }

  const fixed = (Math.round(centavos) / 100).toFixed(2);
  return fixed.replace(/\.00$/, "");
}
