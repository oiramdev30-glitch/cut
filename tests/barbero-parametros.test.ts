import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barberias, barberos, citas } from "../src/db/schema";
import { resolverParametrosBarbero } from "../src/lib/availability";
import { crearCitaManual, reprogramarCita } from "../src/server/actions";
import {
  actualizarBarbero,
  crearBarbero,
} from "../src/server/actions/barberos";
import { createBooking } from "../src/server/actions/booking";
import { getAvailability } from "../src/server/queries/availability";
import {
  BARBERIA_A,
  BARBERO_A1,
  BARBERO_A2,
  DATE,
  NOW,
  SERVICIO_BARBA_A,
  SERVICIO_CORTE_A,
  START_0900,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_B,
  CONTEXTO_BARBERO_A,
} from "./helpers/panel-context";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

async function reservar(
  barberoId: string,
  servicioId: string,
  start: string
) {
  return createBooking(
    {
      slug: "barberia-a",
      servicioId,
      barberoId,
      start,
      nombre: "Ana",
      telefono: "3312345678",
      origen: "web",
      now: NOW,
    },
    db
  );
}

async function insertarCita(
  barberoId: string,
  inicio: string,
  fin: string
) {
  return db
    .insert(citas)
    .values({
      barberiaId: BARBERIA_A,
      barberoId,
      inicio,
      fin,
      estado: "confirmada",
    })
    .returning();
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

describe("parámetros por barbero", () => {
  it("dos barberos con buffers distintos ofrecen horarios distintos", async () => {
    await db
      .update(barberos)
      .set({ bufferMin: 15 })
      .where(eq(barberos.id, BARBERO_A2));

    await insertarCita(
      BARBERO_A1,
      "2026-01-15T16:00:00.000Z",
      "2026-01-15T16:30:00.000Z"
    );
    await insertarCita(
      BARBERO_A2,
      "2026-01-15T16:00:00.000Z",
      "2026-01-15T16:30:00.000Z"
    );

    const slotsA1 = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_BARBA_A,
        barberoId: BARBERO_A1,
        now: NOW,
      },
      db
    );
    const slotsA2 = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_BARBA_A,
        barberoId: BARBERO_A2,
        now: NOW,
      },
      db
    );

    const inicioA1 = slotsA1.map((slot) => slot.toISOString());
    const inicioA2 = slotsA2.map((slot) => slot.toISOString());

    expect(inicioA1).toContain("2026-01-15T15:30:00.000Z");
    expect(inicioA2).not.toContain("2026-01-15T15:30:00.000Z");
  });

  it("'any' respeta el buffer de cada barbero", async () => {
    await db
      .update(barberos)
      .set({ bufferMin: 15 })
      .where(eq(barberos.id, BARBERO_A2));

    await insertarCita(
      BARBERO_A1,
      "2026-01-15T16:00:00.000Z",
      "2026-01-15T16:30:00.000Z"
    );
    await insertarCita(
      BARBERO_A2,
      "2026-01-15T16:00:00.000Z",
      "2026-01-15T16:30:00.000Z"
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

    const slot = slots.find(
      (candidate) => candidate.start.toISOString() === "2026-01-15T15:30:00.000Z"
    );

    expect(slot?.barberIds).toContain(BARBERO_A1);
    expect(slot?.barberIds).not.toContain(BARBERO_A2);
  });

  it("la reserva usa el buffer del barbero para calcular el fin", async () => {
    await db
      .update(barberos)
      .set({ bufferMin: 15 })
      .where(eq(barberos.id, BARBERO_A2));

    const result = await reservar(
      BARBERO_A2,
      SERVICIO_BARBA_A,
      "2026-01-15T17:00:00.000Z"
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.fin).toBe("2026-01-15T17:35:00.000Z");
    expect(result.totalCentavos).toBe(8000);
  });

  it("cambiar el buffer no altera las citas existentes", async () => {
    const created = await reservar(
      BARBERO_A1,
      SERVICIO_BARBA_A,
      "2026-01-15T17:00:00.000Z"
    );

    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    expect(created.fin).toBe("2026-01-15T17:20:00.000Z");

    await db
      .update(barberos)
      .set({ bufferMin: 15 })
      .where(eq(barberos.id, BARBERO_A1));

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, created.citaId));

    expect(new Date(cita.fin).toISOString()).toBe(
      "2026-01-15T17:20:00.000Z"
    );
  });

  it("un barbero nulo cae al buffer y paso de la barbería", async () => {
    expect(
      resolverParametrosBarbero(
        { bufferMin: 10, pasoAgendaMin: 30 },
        { bufferMin: null, pasoAgendaMin: null }
      )
    ).toEqual({ bufferMin: 10, pasoMin: 30 });

    await db
      .update(barberias)
      .set({ bufferMin: 10 })
      .where(eq(barberias.id, BARBERIA_A));

    const result = await reservar(
      BARBERO_A1,
      SERVICIO_BARBA_A,
      "2026-01-15T17:00:00.000Z"
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.fin).toBe("2026-01-15T17:30:00.000Z");
    }
  });

  it("reprogramar usa el buffer del barbero de destino", async () => {
    const created = await reservar(
      BARBERO_A1,
      SERVICIO_CORTE_A,
      START_0900
    );

    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    await db
      .update(barberos)
      .set({ bufferMin: 15 })
      .where(eq(barberos.id, BARBERO_A2));

    expect(
      await reprogramarCita(
        {
          context: CONTEXTO_A,
          citaId: created.citaId,
          barberoId: BARBERO_A2,
          fecha: DATE,
          hora: "10:00",
        },
        db
      )
    ).toEqual({ ok: true, citaId: created.citaId });

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, created.citaId));

    expect(new Date(cita.fin).toISOString()).toBe(
      "2026-01-15T16:45:00.000Z"
    );
  });

  it("la cita manual usa el buffer del barbero", async () => {
    await db
      .update(barberos)
      .set({ bufferMin: 15 })
      .where(eq(barberos.id, BARBERO_A2));

    const result = await crearCitaManual(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A2,
        servicioId: SERVICIO_BARBA_A,
        fecha: DATE,
        hora: "10:00",
        nombre: "Juan",
        telefono: "3312345678",
        now: NOW,
      },
      db
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.inicio).toBe("2026-01-15T16:00:00.000Z");
      expect(result.fin).toBe("2026-01-15T16:35:00.000Z");
    }
  });
});

describe("validación en el panel de barberos", () => {
  it("rechaza buffers y pasos fuera de rango", async () => {
    expect(
      await actualizarBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          nombre: "Barbero A1",
          orden: 1,
          bufferMin: 61,
        },
        db
      )
    ).toEqual({ ok: false, code: "BUFFER_INVALIDO" });

    expect(
      await actualizarBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          nombre: "Barbero A1",
          orden: 1,
          bufferMin: -1,
        },
        db
      )
    ).toEqual({ ok: false, code: "BUFFER_INVALIDO" });

    expect(
      await actualizarBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          nombre: "Barbero A1",
          orden: 1,
          pasoAgendaMin: 20,
        },
        db
      )
    ).toEqual({ ok: false, code: "PASO_INVALIDO" });

    expect(
      await crearBarbero(
        { context: CONTEXTO_A, nombre: "Nuevo", bufferMin: 61 },
        db
      )
    ).toEqual({ ok: false, code: "BUFFER_INVALIDO" });
  });

  it("guarda buffer y paso personalizados", async () => {
    const result = await actualizarBarbero(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        nombre: "Barbero A1",
        orden: 1,
        bufferMin: 15,
        pasoAgendaMin: 30,
      },
      db
    );

    expect(result).toMatchObject({ ok: true, horariosDesalineados: 0 });

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A1));

    expect(barbero).toMatchObject({ bufferMin: 15, pasoAgendaMin: 30 });
  });

  it("aísla los cambios entre barberías", async () => {
    await db
      .update(barberos)
      .set({ bufferMin: 20 })
      .where(eq(barberos.id, BARBERO_A1));

    expect(
      await actualizarBarbero(
        {
          context: CONTEXTO_B,
          barberoId: BARBERO_A1,
          nombre: "Ajeno",
          orden: 1,
          bufferMin: 5,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A1));

    expect(barbero.nombre).toBe("Barbero A1");
    expect(barbero.bufferMin).toBe(20);
  });

  it("exige rol de dueño", async () => {
    expect(
      await actualizarBarbero(
        {
          context: CONTEXTO_BARBERO_A,
          barberoId: BARBERO_A1,
          nombre: "No permitido",
          bufferMin: 5,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await crearBarbero(
        { context: CONTEXTO_BARBERO_A, nombre: "No permitido" },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });
});
