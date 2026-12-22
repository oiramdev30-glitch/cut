import {
  normalizarEspacios,
  type ResultadoPaso,
} from "./borrador";

export interface BorradorPerfil {
  nombre: string;
}

export function borradorPerfilInicial(nombre: string): BorradorPerfil {
  return { nombre };
}

/** El nombre se compara con espacios colapsados ("  Ana  " es "Ana"). */
export function sonIgualesPerfil(
  borrador: BorradorPerfil,
  guardado: BorradorPerfil,
): boolean {
  return (
    normalizarEspacios(borrador.nombre) === normalizarEspacios(guardado.nombre)
  );
}

export interface AccionesGuardadoPerfil {
  actualizar: (campos: BorradorPerfil) => Promise<ResultadoPaso<undefined>>;
}

export interface EntradaGuardadoPerfil {
  borrador: BorradorPerfil;
  guardado: BorradorPerfil;
  acciones: AccionesGuardadoPerfil;
}

export type ResultadoGuardarPerfil =
  | { ok: true; valor: BorradorPerfil }
  | { ok: false; error: string; codigo?: string };

/** Guardado de Perfil en un paso, sin llamar a la acción si no hay cambios. */
export async function guardarPerfilBorrador({
  borrador,
  guardado,
  acciones,
}: EntradaGuardadoPerfil): Promise<ResultadoGuardarPerfil> {
  if (sonIgualesPerfil(borrador, guardado)) {
    return { ok: true, valor: borrador };
  }

  const resultado = await acciones.actualizar(borrador);
  if (!resultado.ok) {
    return { ok: false, error: resultado.error, codigo: resultado.codigo };
  }

  return { ok: true, valor: borrador };
}
