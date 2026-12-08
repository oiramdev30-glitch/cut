import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barberos, citas } from "../src/db/schema";
import {
  cancelBookingByBusiness,
  cancelBookingByToken,
  createBooking,
} from "../src/server/actions";
import type { CreateBookingResult } from "../src/server/actions";
import {
  getAvailability,
  getBarberiaById,
  getBarberiaBySlug,
  getBarberoById,
  getDayData,
  getServicio,
  getServicioForBarber,
  listBarberos,
  listBarberosPorServicio,
  listServicios,
} from "../src/server/queries";
import { hashToken, generateToken } from "../src/server/tokens";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  BARBERO_A2,
  BARBERO_B1,
  DATE,
  NOW,
  SERVICIO_BARBA_A,
  SERVICIO_COMBO_A,
  SERVICIO_CORTE_A,
  SERVICIO_CORTE_B,
  START_0900,
  START_1000,
  START_1100,
  START_1200,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const MISSING_ID = "99999999-9999-4999-8999-999999999999";

function okBooking(result: CreateBookingResult) {
  if (!result.ok) {
    throw new Error(`Se esperaba éxito, se recibió ${result.code}`);
  }
  return result;
}

async function book(
  overrides: Partial<Parameters<typeof createBooking>[0]> = {}
) {
  return createBooking(
    {
      slug: "barberia-a",
      servicioId: SERVICIO_CORTE_A,
      barberoId: BARBERO_A1,
      start: START_0900,
      nombre: "Cliente Prueba",
      telefono: "33 1234 5678",
      origen: "web",
      now: NOW,
      ...overrides,
    },
    db
  );
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

describe("consultas de barbería", () => {
  it("obtiene la barbería por slug solo si está activa", async () => {
    const found = await getBarberiaBySlug("barberia-a", db);
    expect(found?.id).toBe(BARBERIA_A);

    expect(await getBarberiaBySlug("no-existe", db)).toBeNull();

    await db.execute(
      sql`UPDATE barberias SET activa = false WHERE id = ${BARBERIA_A}`
    );
    expect(await getBarberiaBySlug("barberia-a", db)).toBeNull();
  });

  it("obtiene la barbería por id y respeta el tenant", async () => {
    expect((await getBarberiaById(BARBERIA_A, db))?.slug).toBe("barberia-a");
    expect((await getBarberiaById(BARBERIA_B, db))?.slug).toBe("barberia-b");
    expect(await getBarberiaById(MISSING_ID, db)).toBeNull();
  });
});

describe("catálogo por tenant", () => {
  it("lista solo servicios activos y no archivados de la barbería", async () => {
    const serviciosA = await listServicios(BARBERIA_A, db);
    expect(serviciosA.map((servicio) => servicio.id)).toEqual([
      SERVICIO_CORTE_A,
      SERVICIO_BARBA_A,
      SERVICIO_COMBO_A,
    ]);

    const serviciosB = await listServicios(BARBERIA_B, db);
    expect(serviciosB.map((servicio) => servicio.id)).toEqual([
      SERVICIO_CORTE_B,
    ]);

    await db.execute(
      sql`UPDATE servicios SET archived_at = now() WHERE id = ${SERVICIO_BARBA_A}`
    );
    await db.execute(
      sql`UPDATE servicios SET activo = false WHERE id = ${SERVICIO_COMBO_A}`
    );

    expect((await listServicios(BARBERIA_A, db)).map((s) => s.id)).toEqual([
      SERVICIO_CORTE_A,
    ]);
  });

  it("lista solo barberos activos de la barbería ordenados por orden", async () => {
    const barberosA = await listBarberos(BARBERIA_A, db);
    expect(barberosA.map((barbero) => barbero.id)).toEqual([
      BARBERO_A1,
      BARBERO_A2,
    ]);

    const barberosB = await listBarberos(BARBERIA_B, db);
    expect(barberosB.map((barbero) => barbero.id)).toEqual([BARBERO_B1]);

    await db.execute(
      sql`UPDATE barberos SET archived_at = now() WHERE id = ${BARBERO_A2}`
    );
    expect((await listBarberos(BARBERIA_A, db)).map((b) => b.id)).toEqual([
      BARBERO_A1,
    ]);
  });

  it("excluye barberos desactivados aunque no estén archivados", async () => {
    await db.execute(
      sql`UPDATE barberos SET activo = false WHERE id = ${BARBERO_A2}`
    );

    expect((await listBarberos(BARBERIA_A, db)).map((b) => b.id)).toEqual([
      BARBERO_A1,
    ]);

    const [desactivado] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A2));
    expect(desactivado).toMatchObject({
      barberiaId: BARBERIA_A,
      activo: false,
      archivedAt: null,
    });
  });

  it("agrupa los barberos activos por servicio", async () => {
    const mapa = await listBarberosPorServicio(BARBERIA_A, db);

    expect(mapa[SERVICIO_CORTE_A]).toEqual([BARBERO_A1, BARBERO_A2]);
    expect(mapa[SERVICIO_BARBA_A]).toEqual([BARBERO_A1, BARBERO_A2]);
    expect(mapa[SERVICIO_CORTE_B]).toBeUndefined();

    await db.execute(
      sql`UPDATE barberos SET activo = false WHERE id = ${BARBERO_A2}`
    );

    expect((await listBarberosPorServicio(BARBERIA_A, db))[SERVICIO_CORTE_A]).toEqual([
      BARBERO_A1,
    ]);
  });

  it("no devuelve barberos ni servicios de otra barbería", async () => {
    expect(await getBarberoById(BARBERIA_A, BARBERO_B1, db)).toBeNull();
    expect(await getServicio(BARBERIA_A, SERVICIO_CORTE_B, db)).toBeNull();
    expect(await getBarberoById(BARBERIA_B, BARBERO_B1, db)).not.toBeNull();
  });

  it("aplica los overrides de duración y precio del barbero", async () => {
    const base = await getServicioForBarber(
      BARBERIA_A,
      BARBERO_A1,
      SERVICIO_CORTE_A,
      db
    );
    expect(base).toMatchObject({ duracionMin: 30, precioCentavos: 15000 });

    const override = await getServicioForBarber(
      BARBERIA_A,
      BARBERO_A2,
      SERVICIO_CORTE_A,
      db
    );
    expect(override).toMatchObject({ duracionMin: 60, precioCentavos: 18000 });

    expect(
      await getServicioForBarber(
        BARBERIA_B,
        BARBERO_B1,
        SERVICIO_CORTE_A,
        db
      )
    ).toBeNull();
  });
});

describe("datos del día", () => {
  it("combina horarios, bloqueos y citas del barbero", async () => {
    await db.execute(
      sql`INSERT INTO bloqueos (barberia_id, barbero_id, inicio, fin)
          VALUES (${BARBERIA_A}, ${BARBERO_A1}, '2026-01-15T16:00:00Z', '2026-01-15T17:00:00Z')`
    );
    await db.execute(
      sql`INSERT INTO bloqueos (barberia_id, barbero_id, inicio, fin)
          VALUES (${BARBERIA_A}, NULL, '2026-01-15T18:00:00Z', '2026-01-15T19:00:00Z')`
    );
    await db.execute(
      sql`INSERT INTO bloqueos (barberia_id, barbero_id, inicio, fin)
          VALUES (${BARBERIA_A}, ${BARBERO_A2}, '2026-01-15T20:00:00Z', '2026-01-15T21:00:00Z')`
    );

    await db.execute(
      sql`INSERT INTO citas (barberia_id, barbero_id, inicio, fin, estado)
          VALUES (${BARBERIA_A}, ${BARBERO_A1}, '2026-01-15T15:00:00Z', '2026-01-15T15:30:00Z', 'confirmada')`
    );
    await db.execute(
      sql`INSERT INTO citas (barberia_id, barbero_id, inicio, fin, estado)
          VALUES (${BARBERIA_A}, ${BARBERO_A1}, '2026-01-15T17:00:00Z', '2026-01-15T17:30:00Z', 'completada')`
    );
    await db.execute(
      sql`INSERT INTO citas (barberia_id, barbero_id, inicio, fin, estado)
          VALUES (${BARBERIA_A}, ${BARBERO_A1}, '2026-01-15T15:30:00Z', '2026-01-15T16:00:00Z', 'cancelada_cliente')`
    );
    await db.execute(
      sql`INSERT INTO citas (barberia_id, barbero_id, inicio, fin, estado)
          VALUES (${BARBERIA_A}, ${BARBERO_A2}, '2026-01-15T15:00:00Z', '2026-01-15T15:30:00Z', 'confirmada')`
    );

    const day = await getDayData(BARBERIA_A, BARBERO_A1, DATE, db);
    expect(day).not.toBeNull();
    expect(day?.timezone).toBe("America/Mexico_City");
    expect(day?.dayOfWeek).toBe(4);
    expect(day?.workingIntervals).toEqual([
      { start: "09:00", end: "18:00" },
    ]);
    expect(day?.blocks).toHaveLength(2);
    expect(day?.blocks.map((block) => block.start.toISOString())).toEqual([
      "2026-01-15T16:00:00.000Z",
      "2026-01-15T18:00:00.000Z",
    ]);
    expect(day?.appointments).toHaveLength(2);
    expect(
      day?.appointments.map((appointment) => appointment.start.toISOString())
    ).toEqual(["2026-01-15T15:00:00.000Z", "2026-01-15T17:00:00.000Z"]);
  });
});

describe("disponibilidad con base de datos", () => {
  it("devuelve los slots de un barbero en su zona horaria", async () => {
    const slots = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        now: NOW,
      },
      db
    );

    expect(slots).toHaveLength(18);
    expect(slots[0].toISOString()).toBe("2026-01-15T15:00:00.000Z");
    expect(slots.at(-1)?.toISOString()).toBe("2026-01-15T23:30:00.000Z");
  });

  it("descuenta bloqueos y usa el override de duración del barbero", async () => {
    await db.execute(
      sql`INSERT INTO bloqueos (barberia_id, barbero_id, inicio, fin)
          VALUES (${BARBERIA_A}, ${BARBERO_A1}, '2026-01-15T16:00:00Z', '2026-01-15T17:00:00Z')`
    );

    const conBloqueo = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        now: NOW,
      },
      db
    );
    expect(conBloqueo).toHaveLength(16);
    expect(
      conBloqueo.some(
        (slot) => slot.toISOString() === "2026-01-15T16:00:00.000Z"
      )
    ).toBe(false);
    expect(
      conBloqueo.some(
        (slot) => slot.toISOString() === "2026-01-15T16:30:00.000Z"
      )
    ).toBe(false);

    const override = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A2,
        now: NOW,
      },
      db
    );
    expect(override).toHaveLength(17);
    expect(override.at(-1)?.toISOString()).toBe(
      "2026-01-15T23:00:00.000Z"
    );
  });

  it("con 'any' une barberos y respeta el orden de atención", async () => {
    const slots = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_CORTE_A,
        barberoId: "any",
        now: NOW,
      },
      db
    );

    expect(slots).toHaveLength(18);
    const ultimo = slots.find(
      (slot) => slot.start.toISOString() === "2026-01-15T23:30:00.000Z"
    );
    expect(ultimo?.barberIds).toEqual([BARBERO_A1]);

    const penultimo = slots.find(
      (slot) => slot.start.toISOString() === "2026-01-15T23:00:00.000Z"
    );
    expect(penultimo?.barberIds).toEqual([BARBERO_A1, BARBERO_A2]);

    const primero = slots.find(
      (slot) => slot.start.toISOString() === "2026-01-15T15:00:00.000Z"
    );
    expect(primero?.barberIds).toEqual([BARBERO_A1, BARBERO_A2]);
  });

  it("excluye al barbero ocupado y deja al que sí puede atender", async () => {
    await db.execute(
      sql`INSERT INTO citas (barberia_id, barbero_id, inicio, fin, estado)
          VALUES (${BARBERIA_A}, ${BARBERO_A1}, '2026-01-15T15:00:00Z', '2026-01-15T15:30:00Z', 'confirmada')`
    );
    await db.execute(
      sql`INSERT INTO citas (barberia_id, barbero_id, inicio, fin, estado)
          VALUES (${BARBERIA_A}, ${BARBERO_A2}, '2026-01-15T15:30:00Z', '2026-01-15T16:30:00Z', 'confirmada')`
    );

    const slots = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_BARBA_A,
        barberoId: "any",
        now: NOW,
      },
      db
    );

    expect(
      slots.find(
        (slot) => slot.start.toISOString() === "2026-01-15T15:00:00.000Z"
      )?.barberIds
    ).toEqual([BARBERO_A2]);
    expect(
      slots.find(
        (slot) => slot.start.toISOString() === "2026-01-15T15:30:00.000Z"
      )?.barberIds
    ).toEqual([BARBERO_A1]);
  });

  it("devuelve vacío sin horario, fuera de rango o en fecha pasada", async () => {
    const domingo = "2026-01-18";
    expect(
      await getAvailability(
        {
          slug: "barberia-a",
          date: domingo,
          servicioId: SERVICIO_CORTE_A,
          barberoId: BARBERO_A1,
          now: new Date("2026-01-18T12:00:00.000Z"),
        },
        db
      )
    ).toEqual([]);

    expect(
      await getAvailability(
        {
          slug: "barberia-a",
          date: "2026-02-20",
          servicioId: SERVICIO_CORTE_A,
          barberoId: BARBERO_A1,
          now: NOW,
        },
        db
      )
    ).toEqual([]);

    expect(
      await getAvailability(
        {
          slug: "barberia-a",
          date: "2026-01-14",
          servicioId: SERVICIO_CORTE_A,
          barberoId: BARBERO_A1,
          now: NOW,
        },
        db
      )
    ).toEqual([]);
  });

  it("rechaza slug, servicio, barbero y fecha inválidos", async () => {
    await expect(
      getAvailability(
        {
          slug: "no-existe",
          date: DATE,
          servicioId: SERVICIO_CORTE_A,
          barberoId: BARBERO_A1,
          now: NOW,
        },
        db
      )
    ).rejects.toThrow("Barbería no encontrada");

    await expect(
      getAvailability(
        {
          slug: "barberia-a",
          date: DATE,
          servicioId: SERVICIO_CORTE_B,
          barberoId: BARBERO_A1,
          now: NOW,
        },
        db
      )
    ).rejects.toThrow("Servicio no encontrado");

    await expect(
      getAvailability(
        {
          slug: "barberia-a",
          date: DATE,
          servicioId: SERVICIO_CORTE_A,
          barberoId: BARBERO_B1,
          now: NOW,
        },
        db
      )
    ).rejects.toThrow("Barbero no encontrado");

    await expect(
      getAvailability(
        {
          slug: "barberia-a",
          date: "2026-02-30",
          servicioId: SERVICIO_CORTE_A,
          barberoId: BARBERO_A1,
          now: NOW,
        },
        db
      )
    ).rejects.toThrow();
  });
});

describe("crear reserva", () => {
  it("crea cita, cliente y snapshot del servicio con token", async () => {
    const result = okBooking(await book());

    expect(result.barberoId).toBe(BARBERO_A1);
    expect(result.inicio).toBe("2026-01-15T15:00:00.000Z");
    expect(result.fin).toBe("2026-01-15T15:30:00.000Z");
    expect(result.totalCentavos).toBe(15000);

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, result.citaId));
    expect(cita.estado).toBe("confirmada");
    expect(cita.origen).toBe("web");
    expect(cita.tokenHash).toBe(hashToken(result.token));

    const clientesRows = await db.execute(
      sql`SELECT nombre, telefono_e164 FROM clientes WHERE id = ${cita.clienteId}`
    );
    expect(clientesRows[0]).toMatchObject({
      nombre: "Cliente Prueba",
      telefono_e164: "+523312345678",
    });

    const serviciosRows = await db.execute(
      sql`SELECT nombre, duracion_min, precio_centavos FROM cita_servicios WHERE cita_id = ${result.citaId}`
    );
    expect(serviciosRows[0]).toMatchObject({
      nombre: "Corte",
      duracion_min: 30,
      precio_centavos: 15000,
    });
  });

  it("aplica el override del barbero al total y al fin", async () => {
    const result = okBooking(
      await book({ barberoId: BARBERO_A2, servicioId: SERVICIO_CORTE_A })
    );
    expect(result.barberoId).toBe(BARBERO_A2);
    expect(result.totalCentavos).toBe(18000);
    expect(result.fin).toBe("2026-01-15T16:00:00.000Z");
  });

  it("elige al barbero libre cuando se pide 'any'", async () => {
    await db.execute(
      sql`INSERT INTO citas (barberia_id, barbero_id, inicio, fin, estado)
          VALUES (${BARBERIA_A}, ${BARBERO_A1}, '2026-01-15T15:00:00Z', '2026-01-15T15:30:00Z', 'confirmada')`
    );

    const result = okBooking(
      await book({ barberoId: "any", start: START_0900 })
    );
    expect(result.barberoId).toBe(BARBERO_A2);
    expect(result.fin).toBe("2026-01-15T16:00:00.000Z");
    expect(result.totalCentavos).toBe(18000);
  });

  it("rechaza datos, teléfono, slug, servicio y barbero inválidos", async () => {
    expect((await book({ telefono: "abc" })).ok).toBe(false);
    expect(await book({ telefono: "abc" })).toMatchObject({
      ok: false,
      code: "TELEFONO_INVALIDO",
    });

    expect(await book({ start: "no-es-fecha" })).toMatchObject({
      ok: false,
      code: "DATOS_INVALIDOS",
    });
    expect(await book({ barberoId: "no-uuid" })).toMatchObject({
      ok: false,
      code: "DATOS_INVALIDOS",
    });

    expect(await book({ slug: "no-existe" })).toMatchObject({
      ok: false,
      code: "BARBERIA_NO_ENCONTRADA",
    });
    expect(await book({ servicioId: MISSING_ID })).toMatchObject({
      ok: false,
      code: "SERVICIO_NO_ENCONTRADO",
    });
    expect(await book({ barberoId: MISSING_ID })).toMatchObject({
      ok: false,
      code: "BARBERO_NO_ENCONTRADO",
    });
  });

  it("rechaza reservas si la barbería está suspendida y las acepta al reactivar", async () => {
    await db.execute(
      sql`UPDATE barberias SET activa = false WHERE id = ${BARBERIA_A}`
    );

    expect(await book()).toMatchObject({
      ok: false,
      code: "BARBERIA_NO_ENCONTRADA",
    });

    await db.execute(
      sql`UPDATE barberias SET activa = true WHERE id = ${BARBERIA_A}`
    );

    expect((await book()).ok).toBe(true);
  });

  it("rechaza un slot fuera de horario o ya ocupado", async () => {
    expect(
      await book({ start: "2026-01-15T14:00:00.000Z" })
    ).toMatchObject({ ok: false, code: "SLOT_NO_DISPONIBLE" });

    await book();
    expect(await book({ telefono: "33 1111 2222" })).toMatchObject({
      ok: false,
      code: "SLOT_NO_DISPONIBLE",
    });
  });

  it("impide más de 3 citas futuras confirmadas por cliente", async () => {
    expect((await book({ start: START_0900 })).ok).toBe(true);
    expect((await book({ start: START_1000 })).ok).toBe(true);
    expect((await book({ start: START_1100 })).ok).toBe(true);

    expect(await book({ start: START_1200 })).toMatchObject({
      ok: false,
      code: "LIMITE_CITAS",
    });
  });

  it("genera tokens distintos y únicos por reserva", async () => {
    const first = okBooking(await book({ start: START_0900 }));
    const second = okBooking(
      await book({ start: START_1000, telefono: "33 1111 2222" })
    );

    expect(first.token).not.toBe(second.token);
    expect(hashToken(first.token)).not.toBe(hashToken(second.token));
  });

  it("ante dos reservas simultáneas al mismo hueco solo una gana", async () => {
    const [first, second] = await Promise.all([
      book({ telefono: "33 1111 2222" }),
      book({ telefono: "33 3333 4444" }),
    ]);

    expect([first.ok, second.ok].filter(Boolean)).toHaveLength(1);
  });
});

describe("cancelar reserva", () => {
  it("cancela por token dentro del plazo y libera el slot", async () => {
    const created = okBooking(await book());

    const result = await cancelBookingByToken(
      { token: created.token, now: NOW },
      db
    );
    expect(result).toEqual({ ok: true, citaId: created.citaId });

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, created.citaId));
    expect(cita.estado).toBe("cancelada_cliente");
    expect(cita.canceladaAt).not.toBeNull();

    const slots = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        now: NOW,
      },
      db
    );
    expect(
      slots.some((slot) => slot.toISOString() === START_0900)
    ).toBe(true);
  });

  it("rechaza token inválido, cita ya cancelada o completada", async () => {
    expect(
      await cancelBookingByToken({ token: "inventado", now: NOW }, db)
    ).toMatchObject({ ok: false, code: "TOKEN_INVALIDO" });

    const created = okBooking(await book());
    expect(
      await cancelBookingByToken({ token: created.token, now: NOW }, db)
    ).toMatchObject({ ok: true });

    expect(
      await cancelBookingByToken({ token: created.token, now: NOW }, db)
    ).toMatchObject({ ok: false, code: "YA_CANCELADA" });

    const completed = okBooking(
      await book({ start: START_1000, telefono: "33 1111 2222" })
    );
    await db
      .update(citas)
      .set({ estado: "completada" })
      .where(eq(citas.id, completed.citaId));
    expect(
      await cancelBookingByToken({ token: completed.token, now: NOW }, db)
    ).toMatchObject({ ok: false, code: "YA_COMPLETADA" });
  });

  it("rechaza la cancelación fuera del plazo de la barbería", async () => {
    const created = okBooking(await book());

    expect(
      await cancelBookingByToken(
        { token: created.token, now: new Date("2026-01-15T14:00:00.000Z") },
        db
      )
    ).toMatchObject({ ok: false, code: "FUERA_DE_PLAZO" });
  });

  it("permite cancelar al negocio y aísla por tenant", async () => {
    const created = okBooking(await book());

    expect(
      await cancelBookingByBusiness(
        { barberiaId: BARBERIA_B, citaId: created.citaId, now: NOW },
        db
      )
    ).toMatchObject({ ok: false, code: "CITA_NO_ENCONTRADA" });

    expect(
      await cancelBookingByBusiness(
        { barberiaId: BARBERIA_A, citaId: created.citaId, now: NOW },
        db
      )
    ).toEqual({ ok: true, citaId: created.citaId });

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, created.citaId));
    expect(cita.estado).toBe("cancelada_negocio");

    expect(
      await cancelBookingByBusiness(
        { barberiaId: BARBERIA_A, citaId: created.citaId, now: NOW },
        db
      )
    ).toMatchObject({ ok: false, code: "YA_CANCELADA" });

    expect(
      await cancelBookingByBusiness(
        { barberiaId: BARBERIA_A, citaId: MISSING_ID, now: NOW },
        db
      )
    ).toMatchObject({ ok: false, code: "CITA_NO_ENCONTRADA" });
  });

  it("valida el estado no cancelable", async () => {
    const created = okBooking(await book());
    await db
      .update(citas)
      .set({ estado: "no_asistio" })
      .where(eq(citas.id, created.citaId));

    expect(
      await cancelBookingByToken({ token: created.token, now: NOW }, db)
    ).toMatchObject({ ok: false, code: "NO_CANCELABLE" });
  });
});

describe("tokens", () => {
  it("genera tokens seguros y hashes deterministas", () => {
    const token = generateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toBe(hashToken(generateToken()));
  });
});
