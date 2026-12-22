import {
  normalizarEspacios,
  sonNumerosIgualesBorrador,
  type ResultadoPaso,
} from "./borrador";

/** Campos editables de Ajustes como texto, tal como se escriben en el borrador. */
export interface BorradorAjustes {
  nombre: string;
  telefono: string;
  direccion: string;
  pasoAgendaMin: string;
  antelacionMinMin: string;
  anticipacionMaxDias: string;
  bufferMin: string;
  horasLimiteCancelacion: string;
}

export interface AjustesGuardadosIniciales {
  nombre: string;
  telefonoWhatsapp: string | null;
  direccion: string | null;
  pasoAgendaMin: number;
  antelacionMinMin: number;
  anticipacionMaxDias: number;
  bufferMin: number;
  horasLimiteCancelacion: number;
}

export function borradorAjustesInicial(
  ajustes: AjustesGuardadosIniciales,
): BorradorAjustes {
  return {
    nombre: ajustes.nombre,
    telefono: ajustes.telefonoWhatsapp ?? "",
    direccion: ajustes.direccion ?? "",
    pasoAgendaMin: String(ajustes.pasoAgendaMin),
    antelacionMinMin: String(ajustes.antelacionMinMin),
    anticipacionMaxDias: String(ajustes.anticipacionMaxDias),
    bufferMin: String(ajustes.bufferMin),
    horasLimiteCancelacion: String(ajustes.horasLimiteCancelacion),
  };
}

/** El teléfono se compara sin espacios ni separadores de formato. */
export function normalizarTelefonoBorrador(valor: string): string {
  return valor.replace(/[\s().-]/g, "");
}

/**
 * Igualdad de Ajustes: textos con espacios colapsados, teléfono sin formato
 * y números por su valor ("015" equivale a "15"). Volver al valor guardado
 * elimina los cambios.
 */
export function sonIgualesAjustes(
  borrador: BorradorAjustes,
  guardado: BorradorAjustes,
): boolean {
  return (
    normalizarEspacios(borrador.nombre) ===
      normalizarEspacios(guardado.nombre) &&
    normalizarTelefonoBorrador(borrador.telefono) ===
      normalizarTelefonoBorrador(guardado.telefono) &&
    normalizarEspacios(borrador.direccion) ===
      normalizarEspacios(guardado.direccion) &&
    sonNumerosIgualesBorrador(borrador.pasoAgendaMin, guardado.pasoAgendaMin) &&
    sonNumerosIgualesBorrador(
      borrador.antelacionMinMin,
      guardado.antelacionMinMin,
    ) &&
    sonNumerosIgualesBorrador(
      borrador.anticipacionMaxDias,
      guardado.anticipacionMaxDias,
    ) &&
    sonNumerosIgualesBorrador(borrador.bufferMin, guardado.bufferMin) &&
    sonNumerosIgualesBorrador(
      borrador.horasLimiteCancelacion,
      guardado.horasLimiteCancelacion,
    )
  );
}

export interface AccionesGuardadoAjustes {
  actualizar: (
    campos: BorradorAjustes,
  ) => Promise<ResultadoPaso<undefined>>;
}

export interface EntradaGuardadoAjustes {
  borrador: BorradorAjustes;
  guardado: BorradorAjustes;
  acciones: AccionesGuardadoAjustes;
}

export type ResultadoGuardarAjustes =
  | { ok: true; valor: BorradorAjustes }
  | { ok: false; error: string; codigo?: string };

/**
 * Guardado de Ajustes en un paso: si el borrador equivale al estado guardado
 * no se llama a la acción; si hay diferencias se envía el borrador completo
 * con la acción existente (la validación definitiva sigue en servidor).
 */
export async function guardarAjustesBorrador({
  borrador,
  guardado,
  acciones,
}: EntradaGuardadoAjustes): Promise<ResultadoGuardarAjustes> {
  if (sonIgualesAjustes(borrador, guardado)) {
    return { ok: true, valor: borrador };
  }

  const resultado = await acciones.actualizar(borrador);
  if (!resultado.ok) {
    return { ok: false, error: resultado.error, codigo: resultado.codigo };
  }

  return { ok: true, valor: borrador };
}
