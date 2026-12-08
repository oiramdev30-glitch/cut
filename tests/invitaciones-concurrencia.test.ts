import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barberos, invitaciones, membresias, usuarios } from "../src/db/schema";
import { aceptarInvitacion } from "../src/server/actions/invitaciones";
import type { Database } from "../src/server/db";
import { generateToken, hashToken } from "../src/server/tokens";
import {
  BARBERIA_A,
  BARBERO_A1,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const USUARIO_A = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
const USUARIO_B = "cccccccc-cccc-4ccc-8ccc-ccccccccccc2";
const USUARIO_MISMO = "cccccccc-cccc-4ccc-8ccc-ccccccccccc3";
const USUARIO_CREADOR = "cccccccc-cccc-4ccc-8ccc-ccccccccccc4";

const CODIGOS_ESPERADOS = [
  "INVITACION_INVALIDA",
  "BARBERO_YA_LIGADO",
  "USUARIO_YA_TIENE_BARBERIA",
] as const;

async function crearInvitacionConRol(
  rol: "barbero" | "dueno"
): Promise<string> {
  const token = generateToken();

  await db.insert(invitaciones).values({
    barberiaId: BARBERIA_A,
    barberoId: BARBERO_A1,
    rol,
    tokenHash: hashToken(token),
    expiraAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    creadaPor: USUARIO_CREADOR,
  });

  return token;
}

/**
 * Envuelve la base de pruebas para registrar el `pg_backend_pid()` de cada
 * transacción. La barrera impide que una transacción avance hasta que las dos
 * estén abiertas, así que las aceptaciones siempre usan conexiones distintas
 * del pool.
 */
function databaseConBarrera(pids: number[]): Database {
  let liberar: (() => void) | null = null;
  const espera = new Promise<void>((resolve) => {
    liberar = resolve;
  });

  return new Proxy(db, {
    get(target, property, receiver) {
      if (property === "transaction") {
        return async (callback: Parameters<Database["transaction"]>[0]) =>
          target.transaction(async (tx) => {
            const rows = await tx.execute<{ pid: number }>(
              sql`SELECT pg_backend_pid() AS pid`
            );
            pids.push(Number(rows[0]?.pid));

            if (pids.length >= 2) {
              liberar?.();
            }

            await espera;
            return callback(tx);
          });
      }

      return Reflect.get(target, property, receiver);
    },
  });
}

function ganadorDe(results: Awaited<ReturnType<typeof aceptarInvitacion>>[]): string {
  return results[0].ok ? USUARIO_A : USUARIO_B;
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
  await db.insert(usuarios).values([
    { id: USUARIO_A, email: "a@example.com", nombre: "Usuario A" },
    { id: USUARIO_B, email: "b@example.com", nombre: "Usuario B" },
    { id: USUARIO_MISMO, email: "mismo@example.com", nombre: "Mismo" },
    {
      id: USUARIO_CREADOR,
      email: "creador@example.com",
      nombre: "Creador",
    },
  ]);
});

afterAll(async () => {
  await testClient.end();
});

describe("concurrencia de aceptarInvitacion", () => {
  it("el pool de pruebas permite al menos 5 conexiones", () => {
    expect(testClient.options.max).toBeGreaterThanOrEqual(5);
  });

  it("con token de barbero y dos usuarios solo una aceptación gana", async () => {
    const token = await crearInvitacionConRol("barbero");
    const pids: number[] = [];
    const database = databaseConBarrera(pids);

    const results = await Promise.all([aceptarInvitacion({ usuarioId: USUARIO_A, token }, database), aceptarInvitacion({ usuarioId: USUARIO_B, token }, database)]);

    expect(new Set(pids).size).toBe(2);
    expect(results.filter((result) => result.ok)).toHaveLength(1);

    const fallo = results.find((result) => !result.ok);
    expect(fallo).toMatchObject({ ok: false });
    if (fallo && !fallo.ok) {
      expect(CODIGOS_ESPERADOS).toContain(fallo.code);
    }

    const ganador = ganadorDe(results);
    const filas = await db
      .select()
      .from(membresias)
      .where(eq(membresias.barberiaId, BARBERIA_A));

    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ usuarioId: ganador, rol: 1 });

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A1));
    expect(barbero.usuarioId).toBe(ganador);

    const [invitacion] = await db
      .select()
      .from(invitaciones)
      .where(eq(invitaciones.tokenHash, hashToken(token)));
    expect(invitacion.usadaAt).not.toBeNull();
  });

  it("con token de dueño y dos usuarios solo una aceptación gana", async () => {
    const token = await crearInvitacionConRol("dueno");
    const pids: number[] = [];
    const database = databaseConBarrera(pids);

    const results = await Promise.all([aceptarInvitacion({ usuarioId: USUARIO_A, token }, database), aceptarInvitacion({ usuarioId: USUARIO_B, token }, database)]);

    expect(new Set(pids).size).toBe(2);
    expect(results.filter((result) => result.ok)).toHaveLength(1);

    const fallo = results.find((result) => !result.ok);
    expect(fallo).toMatchObject({ ok: false });
    if (fallo && !fallo.ok) {
      expect(CODIGOS_ESPERADOS).toContain(fallo.code);
    }

    const ganador = ganadorDe(results);
    const filas = await db
      .select()
      .from(membresias)
      .where(eq(membresias.barberiaId, BARBERIA_A));

    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ usuarioId: ganador, rol: 0 });

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A1));
    expect(barbero.usuarioId).toBe(ganador);

    const [invitacion] = await db
      .select()
      .from(invitaciones)
      .where(eq(invitaciones.tokenHash, hashToken(token)));
    expect(invitacion.usadaAt).not.toBeNull();
  });

  it("con el mismo usuario solo una aceptación gana y no duplica membresías", async () => {
    const token = await crearInvitacionConRol("barbero");
    const pids: number[] = [];
    const database = databaseConBarrera(pids);

    const results = await Promise.all([aceptarInvitacion({ usuarioId: USUARIO_MISMO, token }, database), aceptarInvitacion({ usuarioId: USUARIO_MISMO, token }, database)]);

    expect(new Set(pids).size).toBe(2);
    expect(results.filter((result) => result.ok)).toHaveLength(1);

    const fallo = results.find((result) => !result.ok);
    expect(fallo).toMatchObject({ ok: false });
    if (fallo && !fallo.ok) {
      expect(CODIGOS_ESPERADOS).toContain(fallo.code);
    }

    const filas = await db
      .select()
      .from(membresias)
      .where(eq(membresias.usuarioId, USUARIO_MISMO));

    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ barberiaId: BARBERIA_A, rol: 1 });

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A1));
    expect(barbero.usuarioId).toBe(USUARIO_MISMO);

    const [invitacion] = await db
      .select()
      .from(invitaciones)
      .where(eq(invitaciones.tokenHash, hashToken(token)));
    expect(invitacion.usadaAt).not.toBeNull();
  });
});
