export interface ModuloBarberia {
  modulo: string;
  activo: boolean;
}

/**
 * Indica si un módulo está activo para una barbería. Si no existe fila para
 * el módulo, se considera inactivo.
 */
export function moduloActivo(
  modulos: readonly ModuloBarberia[],
  nombre: string
): boolean {
  const fila = modulos.find((item) => item.modulo === nombre);
  return fila?.activo === true;
}
