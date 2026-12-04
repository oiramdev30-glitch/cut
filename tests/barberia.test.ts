import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barberias, barberos, membresias, usuarios } from "../src/db/schema";
import {
  RESERVED_SLUGS,
  isReservedSlug,
  slugSchema,
} from "../src/lib/slug";
import { crearBarberia } from "../src/server/actions/barberia";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const USUARIO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const USUARIO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";

async function seedUsuario(
  id: string,
  email: string,
  nombre: string
): Promise<void> {
  await db.insert(usuarios).values({ id, email, nombre });
}

function baseInput(usuarioId: string, slug: string) {
  return {
    usuarioId,
    nombre: "Barbería Centro",
    slug,
    telefono: "33 1234 5678",
    direccion: "Av. Juárez 123",
  };
}

beforeEach(async () => {
  await truncateAll();
});

afterAll(async () => {
  await testClient.end();
});

describe("slugSchema", () => {
  it.each(["barberia-centro", "abc", "a1b", "b".repeat(40)])(
    "acepta el slug %s",
    (value) => {
      expect(slugSchema.parse(value)).toBe(value);
    }
  );

  it.each([
    "ab",
    "-abc",
    "abc-",
    "abc_def",
    "abc def",
    "ábc",
    "b".repeat(41),
  ])("rechaza el slug %s", (value) => {
    expect(slugSchema.safeParse(value).success).toBe(false);
  });

  it("normaliza mayúsculas a minúsculas", () => {
    expect(slugSchema.parse("Mi-Barberia")).toBe("mi-barberia");
  });
});

describe("isReservedSlug", () => {
  it("marca los slugs reservados del contrato", () => {
    for (const slug of [
      "admin",
      "api",
      "panel",
      "login",
      "registro",
      "cancelar",
      "demo-admin",
      "_next",
      "static",
      "app",
      "www",
    ]) {
      expect(RESERVED_SLUGS.has(slug)).toBe(true);
      expect(isReservedSlug(slug)).toBe(true);
    }
  });

  it("no marca un slug normal", () => {
    expect(isReservedSlug("barberia-centro")).toBe(false);
  });
});

describe("crearBarberia", () => {
  it("crea barbería, membresía de dueño y barbero en una transacción", async () => {
    await seedUsuario(USUARIO_A, "ana@example.com", "Ana Dueña");

    const result = await crearBarberia(baseInput(USUARIO_A, "centro"), db);

    if (!result.ok) {
      throw new Error(`Se esperaba éxito, se recibió ${result.code}`);
    }

    expect(result.slug).toBe("centro");

    const [barberia] = await db
      .select()
      .from(barberias)
      .where(eq(barberias.id, result.barberiaId));

    expect(barberia.nombre).toBe("Barbería Centro");
    expect(barberia.slug).toBe("centro");
    expect(barberia.timezone).toBe("America/Mexico_City");
    expect(barberia.telefonoWhatsapp).toBe("+523312345678");
    expect(barberia.direccion).toBe("Av. Juárez 123");
    expect(barberia.pasoAgendaMin).toBe(15);
    expect(barberia.antelacionMinMin).toBe(60);
    expect(barberia.anticipacionMaxDias).toBe(30);
    expect(barberia.horasLimiteCancelacion).toBe(2);
    expect(barberia.bufferMin).toBe(0);
    expect(barberia.activa).toBe(true);

    const [membresia] = await db
      .select()
      .from(membresias)
      .where(eq(membresias.barberiaId, result.barberiaId));

    expect(membresia.usuarioId).toBe(USUARIO_A);
    expect(membresia.rol).toBe(0);

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.barberiaId, result.barberiaId));

    expect(barbero.usuarioId).toBe(USUARIO_A);
    expect(barbero.nombre).toBe("Ana Dueña");
    expect(barbero.orden).toBe(0);
    expect(barbero.activo).toBe(true);
  });

  it("falla con error tipado cuando el slug ya existe", async () => {
    await seedUsuario(USUARIO_A, "ana@example.com", "Ana Dueña");
    await seedUsuario(USUARIO_B, "beto@example.com", "Beto Dueño");

    const first = await crearBarberia(baseInput(USUARIO_A, "centro"), db);
    expect(first.ok).toBe(true);

    const second = await crearBarberia(baseInput(USUARIO_B, "centro"), db);

    expect(second).toEqual({ ok: false, code: "SLUG_EN_USO" });

    const rows = await db.select({ id: barberias.id }).from(barberias);
    expect(rows).toHaveLength(1);
  });

  it("impide que el mismo usuario cree una segunda barbería", async () => {
    await seedUsuario(USUARIO_A, "ana@example.com", "Ana Dueña");

    const first = await crearBarberia(baseInput(USUARIO_A, "centro"), db);
    expect(first.ok).toBe(true);

    const second = await crearBarberia(baseInput(USUARIO_A, "otra"), db);

    expect(second).toEqual({ ok: false, code: "YA_TIENE_BARBERIA" });

    const rows = await db.select({ id: barberias.id }).from(barberias);
    expect(rows).toHaveLength(1);
  });

  it("rechaza slugs reservados sin crear nada", async () => {
    await seedUsuario(USUARIO_A, "ana@example.com", "Ana Dueña");

    const result = await crearBarberia(baseInput(USUARIO_A, "admin"), db);

    expect(result).toEqual({ ok: false, code: "SLUG_RESERVADO" });

    const rows = await db.select({ id: barberias.id }).from(barberias);
    expect(rows).toHaveLength(0);
  });

  it("rechaza un WhatsApp inválido sin crear nada", async () => {
    await seedUsuario(USUARIO_A, "ana@example.com", "Ana Dueña");

    const result = await crearBarberia(
      { ...baseInput(USUARIO_A, "centro"), telefono: "no-es-telefono" },
      db
    );

    expect(result).toEqual({ ok: false, code: "TELEFONO_INVALIDO" });

    const rows = await db.select({ id: barberias.id }).from(barberias);
    expect(rows).toHaveLength(0);
  });

  it("falla si el usuario no existe", async () => {
    const result = await crearBarberia(
      baseInput("99999999-9999-4999-8999-999999999999", "centro"),
      db
    );

    expect(result).toEqual({ ok: false, code: "USUARIO_NO_ENCONTRADO" });
  });

  it("con slugs concurrentes idénticos, exactamente uno gana", async () => {
    await seedUsuario(USUARIO_A, "ana@example.com", "Ana Dueña");
    await seedUsuario(USUARIO_B, "beto@example.com", "Beto Dueño");

    const results = await Promise.all([
      crearBarberia(baseInput(USUARIO_A, "misma"), db),
      crearBarberia(baseInput(USUARIO_B, "misma"), db),
    ]);

    const successes = results.filter((result) => result.ok);
    const failures = results.filter((result) => !result.ok);

    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);

    const failure = failures[0];
    if (!failure.ok) {
      expect(failure.code).toBe("SLUG_EN_USO");
    }

    const rows = await db.select({ id: barberias.id }).from(barberias);
    expect(rows).toHaveLength(1);
  });
});
