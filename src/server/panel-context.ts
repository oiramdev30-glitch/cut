import { esDueno } from "./permissions";
import type { RolMembresia, SessionContext } from "./session";

export interface PanelActor {
  usuarioId: string;
  barberiaId: string;
  rol: RolMembresia;
}

export type DuenoAccess =
  | { ok: true; usuarioId: string; barberiaId: string }
  | { ok: false; code: "NO_AUTORIZADO" };

export function panelActorFromSession(
  context: SessionContext | null
): PanelActor | null {
  if (!context) {
    return null;
  }

  return {
    usuarioId: context.usuario.id,
    barberiaId: context.membresia.barberiaId,
    rol: context.membresia.rol,
  };
}

/**
 * El barberiaId y el rol salen siempre del contexto de sesión, nunca del
 * cliente. Toda acción de escritura del panel exige rol de dueño.
 */
export function requireDueno(
  context: SessionContext | null
): DuenoAccess {
  if (!context || !esDueno(context)) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  return {
    ok: true,
    usuarioId: context.usuario.id,
    barberiaId: context.membresia.barberiaId,
  };
}
