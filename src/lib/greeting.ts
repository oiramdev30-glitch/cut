const HORAS = { manana: 12, tarde: 19 } as const;

/**
 * Saludo según la hora local de la barbería (formato "HH:mm"). No usa la hora
 * del navegador: la zona horaria se resuelve en `src/lib/time.ts`.
 */
export function saludo(hora: string): string {
  const horaNumero = Number.parseInt(hora.slice(0, 2), 10);

  if (Number.isNaN(horaNumero)) {
    return "Buen día";
  }

  if (horaNumero < HORAS.manana) {
    return "Buen día";
  }

  if (horaNumero < HORAS.tarde) {
    return "Buenas tardes";
  }

  return "Buenas noches";
}

export function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}
