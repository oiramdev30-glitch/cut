import type { SessionContext } from "../../src/server/session";
import { BARBERIA_A, BARBERIA_B, BARBERO_A1 } from "./server-fixtures";

export const USUARIO_DUENO_A = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
export const USUARIO_DUENO_B = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
export const USUARIO_BARBERO_A = "dddddddd-dddd-4ddd-8ddd-ddddddddddd3";

export function contextoDueno(
  barberiaId: string,
  usuarioId = USUARIO_DUENO_A
): SessionContext {
  return {
    usuario: {
      id: usuarioId,
      nombre: "Dueño de prueba",
      email: "dueno@example.com",
    },
    membresia: {
      barberiaId,
      rol: "dueno",
    },
    barberoId: null,
  };
}

export const CONTEXTO_A = contextoDueno(BARBERIA_A, USUARIO_DUENO_A);
export const CONTEXTO_B = contextoDueno(BARBERIA_B, USUARIO_DUENO_B);

export const CONTEXTO_BARBERO_A: SessionContext = {
  usuario: {
    id: USUARIO_BARBERO_A,
    nombre: "Barbero de prueba",
    email: "barbero@example.com",
  },
  membresia: {
    barberiaId: BARBERIA_A,
    rol: "barbero",
  },
  barberoId: BARBERO_A1,
};
