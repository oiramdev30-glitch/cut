import {
  normalizarEspacios,
  sonNumerosIgualesBorrador,
  type ResultadoPaso,
} from "./borrador";
import { centavosToPesosInput, parsePesosToCentavos } from "./money";

/** Campos editables de un servicio como texto, tal como se escriben. */
export interface BorradorServicio {
  nombre: string;
  duracionMin: string;
  precio: string;
  orden: string;
}

export interface ServicioGuardadoInicial {
  nombre: string;
  duracionMin: number;
  precioCentavos: number;
  orden: number;
}

export function borradorServicioInicial(
  servicio: ServicioGuardadoInicial,
): BorradorServicio {
  return {
    nombre: servicio.nombre,
    duracionMin: String(servicio.duracionMin),
    precio: centavosToPesosInput(servicio.precioCentavos),
    orden: String(servicio.orden),
  };
}

/**
 * El precio se compara en centavos enteros ("150.5" equivale a "150.50");
 * si un lado no es un monto válido se comparan los textos recortados.
 */
export function sonPreciosIgualesBorrador(
  primero: string,
  segundo: string,
): boolean {
  const centavosPrimero = parsePesosToCentavos(primero);
  const centavosSegundo = parsePesosToCentavos(segundo);

  if (centavosPrimero !== null && centavosSegundo !== null) {
    return centavosPrimero === centavosSegundo;
  }

  return primero.trim() === segundo.trim();
}

/**
 * Igualdad de un servicio: nombre con espacios colapsados, duración y orden
 * por valor numérico y precio en centavos. Revertir un campo al valor
 * guardado elimina el cambio.
 */
export function sonIgualesServicio(
  borrador: BorradorServicio,
  guardado: BorradorServicio,
): boolean {
  return (
    normalizarEspacios(borrador.nombre) ===
      normalizarEspacios(guardado.nombre) &&
    sonNumerosIgualesBorrador(borrador.duracionMin, guardado.duracionMin) &&
    sonPreciosIgualesBorrador(borrador.precio, guardado.precio) &&
    sonNumerosIgualesBorrador(borrador.orden, guardado.orden)
  );
}

export interface AccionesGuardadoServicio {
  actualizar: (
    servicioId: string,
    campos: BorradorServicio,
  ) => Promise<ResultadoPaso<undefined>>;
}

export interface EntradaGuardadoServicio {
  borrador: BorradorServicio;
  guardado: BorradorServicio;
  servicioId: string;
  acciones: AccionesGuardadoServicio;
}

export type ResultadoGuardarServicio =
  | { ok: true; valor: BorradorServicio }
  | { ok: false; error: string; codigo?: string };

/** Guardado de un servicio en un paso, sin llamar a la acción si no cambió. */
export async function guardarServicioBorrador({
  borrador,
  guardado,
  servicioId,
  acciones,
}: EntradaGuardadoServicio): Promise<ResultadoGuardarServicio> {
  if (sonIgualesServicio(borrador, guardado)) {
    return { ok: true, valor: borrador };
  }

  const resultado = await acciones.actualizar(servicioId, borrador);
  if (!resultado.ok) {
    return { ok: false, error: resultado.error, codigo: resultado.codigo };
  }

  return { ok: true, valor: borrador };
}
