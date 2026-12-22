import type { SessionContext } from "./session";

export type PermisoAccion =
  | "agenda.ver"
  | "agenda.gestionar"
  | "agenda.crear_manual"
  | "horarios.ver"
  | "horarios.editar"
  | "bloqueos.gestionar"
  | "perfil.editar"
  | "servicios.gestionar"
  | "barberos.gestionar"
  | "barberos.invitar"
  | "barberos.desligar"
  | "ajustes.editar"
  | "marca.editar"
  | "avisos.gestionar"
  | "lealtad.configurar"
  | "lealtad.sellar"
  | "lealtad.canjear";

export interface PermisoRecurso {
  barberiaId: string;
  barberoId?: string | null;
  bloqueoGlobal?: boolean;
}

/**
 * Código de error para un acceso denegado. Para un barbero se oculta la
 * existencia del recurso ajeno con `NO_ENCONTRADO`; para el resto se usa
 * `NO_AUTORIZADO`.
 */
export function esDueno(context: SessionContext | null): boolean {
  return context?.membresia.rol === "dueno";
}

export function esBarbero(context: SessionContext | null): boolean {
  return context?.membresia.rol === "barbero";
}

export function codigoDenegado(
  context: SessionContext | null,
  ocultarRecursoAjeno = true
): "NO_AUTORIZADO" | "NO_ENCONTRADO" {
  if (!context) {
    return "NO_AUTORIZADO";
  }

  if (ocultarRecursoAjeno && esBarbero(context)) {
    return "NO_ENCONTRADO";
  }

  return "NO_AUTORIZADO";
}

/**
 * Única fuente de verdad de autorización del panel.
 *
 * - El tenant siempre sale del contexto de sesión; un recurso de otra
 *   barbería nunca es accesible.
 * - El dueño puede todo dentro de su barbería.
 * - El barbero solo puede operar sobre su propio barbero: su agenda, sus
 *   horarios, sus bloqueos y su perfil. No puede gestionar servicios,
 *   barberos, invitaciones, ajustes, marca ni avisos.
 */
export function puede(
  context: SessionContext | null,
  accion: PermisoAccion,
  recurso: PermisoRecurso
): boolean {
  if (!context) {
    return false;
  }

  if (recurso.barberiaId !== context.membresia.barberiaId) {
    return false;
  }

  if (esDueno(context)) {
    return true;
  }

  if (context.barberoId === null) {
    return false;
  }

  switch (accion) {
    case "agenda.ver":
    case "agenda.gestionar":
    case "agenda.crear_manual":
    case "horarios.ver":
    case "horarios.editar":
    case "perfil.editar":
    case "lealtad.sellar":
    case "lealtad.canjear":
      return recurso.barberoId === context.barberoId;
    case "bloqueos.gestionar":
      return (
        recurso.bloqueoGlobal !== true &&
        recurso.barberoId === context.barberoId
      );
    case "servicios.gestionar":
    case "barberos.gestionar":
    case "barberos.invitar":
    case "barberos.desligar":
    case "ajustes.editar":
    case "marca.editar":
    case "avisos.gestionar":
    case "lealtad.configurar":
      return false;
  }
}
