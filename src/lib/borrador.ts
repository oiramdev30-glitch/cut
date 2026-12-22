export const MENSAJE_SALIDA =
  "¿Seguro que quieres regresar? Se perderán los cambios no guardados";

export function normalizarEspacios(texto: string): string {
  return texto.trim().replace(/\s+/g, " ");
}

export function normalizarHexBorrador(valor: string): string {
  return valor.trim().toLowerCase();
}

/**
 * Forma canónica de un número escrito en un borrador: "015", "15.0" y " 15 "
 * equivalen a "15". Si no es un número finito se conserva el texto recortado
 * para que la comparación lo trate como un valor distinto.
 */
export function normalizarNumeroBorrador(valor: string): string {
  const texto = valor.trim();
  if (texto === "") {
    return "";
  }

  const numero = Number(texto);
  return Number.isFinite(numero) ? String(numero) : texto;
}

export function sonNumerosIgualesBorrador(
  primero: string,
  segundo: string,
): boolean {
  return normalizarNumeroBorrador(primero) === normalizarNumeroBorrador(segundo);
}

export interface OpcionesEstadoBarra {
  hayCambios: boolean;
  guardando: boolean;
}

export interface EstadoBarraGuardado {
  mostrarRegresar: true;
  mostrarGuardar: boolean;
  deshabilitarGuardar: boolean;
  etiquetaGuardar: "Guardando..." | "Guardar cambios";
  estado: "guardando" | "con_cambios" | "sin_cambios";
}

/**
 * Estado puro de la barra fija de guardado. Sin cambios solo queda disponible
 * "Regresar"; con cambios aparece "Guardar cambios" a la derecha.
 */
export function estadoBarraGuardado({
  hayCambios,
  guardando,
}: OpcionesEstadoBarra): EstadoBarraGuardado {
  return {
    mostrarRegresar: true,
    mostrarGuardar: hayCambios,
    deshabilitarGuardar: guardando,
    etiquetaGuardar: guardando ? "Guardando..." : "Guardar cambios",
    estado: guardando
      ? "guardando"
      : hayCambios
        ? "con_cambios"
        : "sin_cambios",
  };
}

export function requiereConfirmacionSalida(hayCambios: boolean): boolean {
  return hayCambios;
}

export interface EstadoConfirmacionSalida {
  visible: boolean;
  mensaje: string;
  botonSeguir: "Seguir editando";
  botonDescartar: "Descartar cambios";
}

export function estadoConfirmacionSalida(
  abierta: boolean
): EstadoConfirmacionSalida {
  return {
    visible: abierta,
    mensaje: MENSAJE_SALIDA,
    botonSeguir: "Seguir editando",
    botonDescartar: "Descartar cambios",
  };
}

export type DecisionSalida = "seguir_editando" | "descartar_cambios";

export interface ResultadoDecisionSalida {
  cerrarDialogo: true;
  descartarCambios: boolean;
  navegar: boolean;
}

export function resultadoDecisionSalida(
  decision: DecisionSalida
): ResultadoDecisionSalida {
  const descartar = decision === "descartar_cambios";
  return {
    cerrarDialogo: true,
    descartarCambios: descartar,
    navegar: descartar,
  };
}

export type ResultadoPaso<T = undefined> =
  | { ok: true; valor?: T }
  | { ok: false; error: string; codigo?: string };

export interface PasoGuardado<T = undefined> {
  campo: string;
  ejecutar: () => Promise<ResultadoPaso<T>>;
}

export type ResultadoPasosGuardado<T = undefined> =
  | { ok: true; completados: Record<string, T | undefined> }
  | {
      ok: false;
      campo: string;
      error: string;
      codigo?: string;
      completados: Record<string, T | undefined>;
    };

/**
 * Ejecuta pasos de guardado en orden y se detiene en el primer fallo. Los
 * pasos posteriores no se ejecutan; los ya completados quedan registrados.
 */
export async function ejecutarPasosEnOrden<T = undefined>(
  pasos: readonly PasoGuardado<T>[]
): Promise<ResultadoPasosGuardado<T>> {
  const completados: Record<string, T | undefined> = {};

  for (const paso of pasos) {
    const resultado = await paso.ejecutar();
    if (!resultado.ok) {
      return {
        ok: false,
        campo: paso.campo,
        error: resultado.error,
        codigo: resultado.codigo,
        completados,
      };
    }

    completados[paso.campo] = resultado.valor;
  }

  return { ok: true, completados };
}
