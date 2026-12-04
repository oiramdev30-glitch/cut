import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barberias, membresias, usuarios } from "../src/db/schema";
import { getPanelBarberia } from "../src/server/panel";
import {
  getMembresia,
  resolveSessionContext,
  upsertUsuario,
} from "../src/server/session";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const USUARIO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const USUARIO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
const USUARIO_SIN_BARBERIA = "cccccccc-cccc-4ccc-8ccc-ccccccccccc3";

const BARBERIA_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
const BARBERIA_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5";

async function seedBarberias(): Promise<void> {
  await db.insert(barberias).values([
    {
      id: BARBERIA_A,
      nombre: "Barbería A",
      slug: "barberia-a-panel",
    },
    {
      id: BARBERIA_B,
      nombre: "Barbería B",
      slug: "barberia-b-panel",
    },
  ]);
}

async function seedMembresias(): Promise<void> {
  await db.insert(membresias).values([
    { barberiaId: BARBERIA_A, usuarioId: USUARIO_A, rol: 0 },
    { barberiaId: BARBERIA_B, usuarioId: USUARIO_B, rol: 1 },
  ]);
}

beforeEach(async () => {
  await truncateAll();
  await seedBarberias();
  await seedMembresias();
});

afterAll(async () => {
  await testClient.end();
});

describe("upsertUsuario", () => {
  it("crea el usuario la primera vez y usa el correo como nombre", async () => {
    const usuario = await upsertUsuario(
      { id: USUARIO_A, email: "ana@example.com" },
      db
    );

    expect(usuario.id).toBe(USUARIO_A);
    expect(usuario.email).toBe("ana@example.com");
    expect(usuario.nombre).toBe("ana");
  });

  it("actualiza el nombre en visitas posteriores", async () => {
    await upsertUsuario({ id: USUARIO_A, email: "ana@example.com" }, db);

    const actualizado = await upsertUsuario(
      { id: USUARIO_A, email: "ana@example.com", nombre: "Ana Dueña" },
      db
    );

    expect(actualizado.nombre).toBe("Ana Dueña");

    const [row] = await db
      .select({ nombre: usuarios.nombre })
      .from(usuarios)
      .where(eq(usuarios.id, USUARIO_A));

    expect(row.nombre).toBe("Ana Dueña");
  });
});

describe("getMembresia", () => {
  it("devuelve la membresía y traduce el rol", async () => {
    const dueno = await getMembresia(USUARIO_A, db);
    const barbero = await getMembresia(USUARIO_B, db);

    expect(dueno).toEqual({ barberiaId: BARBERIA_A, rol: "dueno" });
    expect(barbero).toEqual({ barberiaId: BARBERIA_B, rol: "barbero" });
  });

  it("devuelve null sin membresía", async () => {
    expect(await getMembresia(USUARIO_SIN_BARBERIA, db)).toBeNull();
  });
});

describe("resolveSessionContext", () => {
  it("crea el usuario y devuelve su membresía del servidor", async () => {
    const context = await resolveSessionContext(
      { id: USUARIO_A, email: "ana@example.com", nombre: "Ana Dueña" },
      db
    );

    expect(context).not.toBeNull();
    expect(context?.usuario.id).toBe(USUARIO_A);
    expect(context?.usuario.email).toBe("ana@example.com");
    expect(context?.usuario.nombre).toBe("Ana Dueña");
    expect(context?.membresia).toEqual({
      barberiaId: BARBERIA_A,
      rol: "dueno",
    });
  });

  it("devuelve null cuando el usuario no tiene membresía", async () => {
    const context = await resolveSessionContext(
      {
        id: USUARIO_SIN_BARBERIA,
        email: "sin@example.com",
        nombre: "Sin Barbería",
      },
      db
    );

    expect(context).toBeNull();

    const [row] = await db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.id, USUARIO_SIN_BARBERIA));

    expect(row.id).toBe(USUARIO_SIN_BARBERIA);
  });

  it("el barberiaId sale de la membresía, no de otra entrada", async () => {
    const contextA = await resolveSessionContext(
      { id: USUARIO_A, email: "ana@example.com" },
      db
    );
    const contextB = await resolveSessionContext(
      { id: USUARIO_B, email: "beto@example.com" },
      db
    );

    expect(contextA?.membresia.barberiaId).toBe(BARBERIA_A);
    expect(contextB?.membresia.barberiaId).toBe(BARBERIA_B);
  });
});

describe("aislamiento del panel", () => {
  it("cada usuario solo obtiene los datos de su propia barbería", async () => {
    const contextA = await resolveSessionContext(
      { id: USUARIO_A, email: "ana@example.com" },
      db
    );
    const contextB = await resolveSessionContext(
      { id: USUARIO_B, email: "beto@example.com" },
      db
    );

    if (!contextA || !contextB) {
      throw new Error("Se esperaban dos contextos de sesión");
    }

    const barberiaA = await getPanelBarberia(contextA, db);
    const barberiaB = await getPanelBarberia(contextB, db);

    expect(barberiaA?.id).toBe(BARBERIA_A);
    expect(barberiaB?.id).toBe(BARBERIA_B);
    expect(barberiaA?.id).not.toBe(BARBERIA_B);
  });
});
