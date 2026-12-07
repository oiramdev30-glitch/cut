import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barberos, invitaciones, membresias, usuarios } from "../src/db/schema";
import {
  aceptarInvitacion,
  crearInvitacion,
  desligarBarbero,
  getInvitacionPorToken,
  revocarInvitacion,
} from "../src/server/actions/invitaciones";
import { listInvitacionesPendientes } from "../src/server/queries/invitaciones";
import { hashToken } from "../src/server/tokens";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  BARBERO_B1,
  NOW,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_B,
  CONTEXTO_BARBERO_A,
  USUARIO_BARBERO_A,
  USUARIO_DUENO_A,
} from "./helpers/panel-context";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const USUARIO_INVITADO = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";

async function insertarUsuario(
  id: string,
  email: string,
  nombre = "Usuario de prueba"
): Promise<void> {
  await db.insert(usuarios).values({ id, email, nombre });
}

async function crearInvitacionValida(
  barberoId = BARBERO_A1
): Promise<{ token: string; invitacionId: string }> {
  const result = await crearInvitacion(
    { context: CONTEXTO_A, barberoId, email: "barbero@example.com" },
    db
  );

  if (!result.ok) {
    throw new Error(`Se esperaba éxito, se recibió ${result.code}`);
  }

  return { token: result.token, invitacionId: result.invitacionId };
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
  await insertarUsuario(USUARIO_DUENO_A, "dueno@example.com", "Dueño");
  await insertarUsuario(USUARIO_BARBERO_A, "barbero@example.com", "Barbero");
  await insertarUsuario(USUARIO_INVITADO, "invitado@example.com", "Invitado");
});

afterAll(async () => {
  await testClient.end();
});

describe("crear invitaciones", () => {
  it("crea una invitación para un barbero sin usuario", async () => {
    const result = await crearInvitacion(
      { context: CONTEXTO_A, barberoId: BARBERO_A1, email: "nuevo@example.com" },
      db
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const [row] = await db
      .select()
      .from(invitaciones)
      .where(eq(invitaciones.id, result.invitacionId));

    expect(row.barberiaId).toBe(BARBERIA_A);
    expect(row.barberoId).toBe(BARBERO_A1);
    expect(row.email).toBe("nuevo@example.com");
    expect(row.tokenHash).toBe(hashToken(result.token));
    expect(row.tokenHash).not.toBe(result.token);
    expect(row.usadaAt).toBeNull();
    expect(row.revocadaAt).toBeNull();
    expect(new Date(row.expiraAt).getTime()).toBeGreaterThan(Date.now());

    const pendientes = await listInvitacionesPendientes(BARBERIA_A, new Date(), db);
    expect(pendientes).toHaveLength(1);
    expect(pendientes[0].barberoNombre).toBe("Barbero A1");
  });

  it("solo el dueño puede invitar", async () => {
    const result = await crearInvitacion(
      { context: CONTEXTO_BARBERO_A, barberoId: BARBERO_A1 },
      db
    );

    expect(result).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("no permite invitar barberos de otra barbería", async () => {
    const result = await crearInvitacion(
      { context: CONTEXTO_A, barberoId: BARBERO_B1 },
      db
    );

    expect(result).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });

  it("no permite invitar un barbero ya vinculado", async () => {
    await db
      .update(barberos)
      .set({ usuarioId: USUARIO_BARBERO_A })
      .where(eq(barberos.id, BARBERO_A1));

    const result = await crearInvitacion(
      { context: CONTEXTO_A, barberoId: BARBERO_A1 },
      db
    );

    expect(result).toEqual({ ok: false, code: "BARBERO_YA_LIGADO" });
  });

  it("revoca una invitación pendiente", async () => {
    const { invitacionId } = await crearInvitacionValida();

    const revoked = await revocarInvitacion(
      { context: CONTEXTO_A, invitacionId },
      db
    );
    expect(revoked).toEqual({ ok: true });

    const [row] = await db
      .select()
      .from(invitaciones)
      .where(eq(invitaciones.id, invitacionId));
    expect(row.revocadaAt).not.toBeNull();

    const pendientes = await listInvitacionesPendientes(BARBERIA_A, new Date(), db);
    expect(pendientes).toHaveLength(0);
  });

  it("no revoca invitaciones de otra barbería", async () => {
    const { invitacionId } = await crearInvitacionValida();

    const result = await revocarInvitacion(
      { context: CONTEXTO_B, invitacionId },
      db
    );

    expect(result).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });
});

describe("aceptar invitaciones", () => {
  it("vincula al usuario con el barbero y crea la membresía", async () => {
    const { token } = await crearInvitacionValida();

    const result = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token },
      db
    );

    expect(result).toEqual({
      ok: true,
      barberiaId: BARBERIA_A,
      barberoId: BARBERO_A1,
    });

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A1));
    expect(barbero.usuarioId).toBe(USUARIO_INVITADO);

    const [membresia] = await db
      .select()
      .from(membresias)
      .where(
        and(
          eq(membresias.barberiaId, BARBERIA_A),
          eq(membresias.usuarioId, USUARIO_INVITADO)
        )
      );
    expect(membresia.rol).toBe(1);

    const [invitacion] = await db
      .select()
      .from(invitaciones)
      .where(eq(invitaciones.barberoId, BARBERO_A1));
    expect(invitacion.usadaAt).not.toBeNull();
  });

  it("no permite reutilizar el token", async () => {
    const { token } = await crearInvitacionValida();

    const first = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token },
      db
    );
    expect(first.ok).toBe(true);

    const second = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token },
      db
    );
    expect(second).toEqual({ ok: false, code: "INVITACION_INVALIDA" });
  });

  it("rechaza invitaciones expiradas", async () => {
    const created = await crearInvitacion(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        now: new Date("2020-01-01T00:00:00.000Z"),
      },
      db
    );
    if (!created.ok) {
      throw new Error("Se esperaba crear la invitación");
    }

    const result = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token: created.token, now: NOW },
      db
    );

    expect(result).toEqual({ ok: false, code: "INVITACION_INVALIDA" });
  });

  it("rechaza invitaciones revocadas", async () => {
    const { token, invitacionId } = await crearInvitacionValida();
    await revocarInvitacion({ context: CONTEXTO_A, invitacionId }, db);

    const result = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token },
      db
    );

    expect(result).toEqual({ ok: false, code: "INVITACION_INVALIDA" });
  });

  it("rechaza un usuario que ya tiene barbería", async () => {
    const { token } = await crearInvitacionValida();
    await db.insert(membresias).values({
      barberiaId: BARBERIA_B,
      usuarioId: USUARIO_INVITADO,
      rol: 0,
    });

    const result = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token },
      db
    );

    expect(result).toEqual({
      ok: false,
      code: "USUARIO_YA_TIENE_BARBERIA",
    });
  });

  it("rechaza si el barbero ya fue vinculado a otro usuario", async () => {
    const { token } = await crearInvitacionValida();
    await insertarUsuario("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2", "otro@example.com");
    await db
      .update(barberos)
      .set({ usuarioId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2" })
      .where(eq(barberos.id, BARBERO_A1));

    const result = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token },
      db
    );

    expect(result).toEqual({ ok: false, code: "BARBERO_YA_LIGADO" });
  });

  it("rechaza un usuario inexistente", async () => {
    const { token } = await crearInvitacionValida();

    const result = await aceptarInvitacion(
      {
        usuarioId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee9",
        token,
      },
      db
    );

    expect(result).toEqual({ ok: false, code: "USUARIO_NO_ENCONTRADO" });
  });

  it("expone la invitación vigente por token", async () => {
    const { token } = await crearInvitacionValida();

    const vigente = await getInvitacionPorToken(token, db);
    expect(vigente).not.toBeNull();
    expect(vigente?.barberiaNombre).toBe("Barbería A");
    expect(vigente?.barberoNombre).toBe("Barbero A1");

    expect(await getInvitacionPorToken("token-invalido", db)).toBeNull();
  });
});

describe("desligar barberos", () => {
  async function vincularBarbero(): Promise<void> {
    await db
      .update(barberos)
      .set({ usuarioId: USUARIO_BARBERO_A })
      .where(eq(barberos.id, BARBERO_A1));
    await db.insert(membresias).values({
      barberiaId: BARBERIA_A,
      usuarioId: USUARIO_BARBERO_A,
      rol: 1,
    });
  }

  it("quita la membresía y el vínculo del barbero", async () => {
    await vincularBarbero();

    const result = await desligarBarbero(
      { context: CONTEXTO_A, barberoId: BARBERO_A1 },
      db
    );
    expect(result).toEqual({ ok: true, barberoId: BARBERO_A1 });

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A1));
    expect(barbero.usuarioId).toBeNull();

    const membresiasRestantes = await db
      .select()
      .from(membresias)
      .where(eq(membresias.usuarioId, USUARIO_BARBERO_A));
    expect(membresiasRestantes).toHaveLength(0);
  });

  it("solo el dueño puede desligar", async () => {
    await vincularBarbero();

    const result = await desligarBarbero(
      { context: CONTEXTO_BARBERO_A, barberoId: BARBERO_A1 },
      db
    );

    expect(result).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("no desliga barberos de otra barbería", async () => {
    const result = await desligarBarbero(
      { context: CONTEXTO_A, barberoId: BARBERO_B1 },
      db
    );

    expect(result).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });

  it("no desliga un barbero sin usuario", async () => {
    const result = await desligarBarbero(
      { context: CONTEXTO_A, barberoId: BARBERO_A1 },
      db
    );

    expect(result).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });
});
