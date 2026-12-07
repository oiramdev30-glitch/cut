import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { citas, barberias, barberos } from "../src/db/schema";
import type { Intervalo } from "../src/lib/schedule";
import { actualizarBarbero } from "../src/server/actions/barberos";
import { reemplazarHorarios } from "../src/server/actions/horarios";
import { getAvailability } from "../src/server/queries/availability";
import { listHorariosBarbero } from "../src/server/queries/panel";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  BARBERO_A2,
  BARBERO_B1,
  DATE,
  NOW,
  SERVICIO_CORTE_A,
  START_0900,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_BARBERO_A,
} from "./helpers/panel-context";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

function semana(
  overrides: Partial<Record<number, Intervalo[]>> = {}
): { diaSemana: number; intervalos: Intervalo[] }[] {
  return Array.from({ length: 7 }, (_, diaSemana) => ({
    diaSemana,
    intervalos: overrides[diaSemana] ?? [],
  }));
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

describe("horarios del panel", () => {
  it("reemplaza la semana y la disponibilidad refleja el cambio", async () => {
    const result = await reemplazarHorarios(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        dias: semana({ 4: [{ inicio: "10:00", fin: "12:00" }] }),
        now: NOW,
      },
      db
    );

    expect(result).toEqual({ ok: true, citasFueraDeHorario: 0 });

    const filas = await listHorariosBarbero(BARBERIA_A, BARBERO_A1, db);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      diaSemana: 4,
      horaInicio: "10:00",
      horaFin: "12:00",
    });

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

    expect(slots.map((slot) => slot.toISOString())).toEqual([
      "2026-01-15T16:00:00.000Z",
      "2026-01-15T16:30:00.000Z",
      "2026-01-15T17:00:00.000Z",
      "2026-01-15T17:30:00.000Z",
    ]);
  });

  it("valida formato, alineación, orden y traslapes", async () => {
    const base = {
      context: CONTEXTO_A,
      barberoId: BARBERO_A1,
      now: NOW,
    };

    expect(
      await reemplazarHorarios(
        {
          ...base,
          dias: semana({ 4: [{ inicio: "9:00", fin: "10:00" }] }),
        },
        db
      )
    ).toEqual({ ok: false, code: "HORA_INVALIDA" });

    expect(
      await reemplazarHorarios(
        {
          ...base,
          dias: semana({ 4: [{ inicio: "10:00", fin: "10:00" }] }),
        },
        db
      )
    ).toEqual({ ok: false, code: "INTERVALO_INVALIDO" });

    expect(
      await reemplazarHorarios(
        {
          ...base,
          dias: semana({ 4: [{ inicio: "09:15", fin: "10:00" }] }),
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ALINEADO" });

    expect(
      await reemplazarHorarios(
        {
          ...base,
          dias: semana({
            4: [
              { inicio: "09:00", fin: "12:00" },
              { inicio: "11:00", fin: "13:00" },
            ],
          }),
        },
        db
      )
    ).toEqual({ ok: false, code: "TRASLAPE" });

    const duplicado = semana();
    duplicado.push({
      diaSemana: 4,
      intervalos: [{ inicio: "09:00", fin: "10:00" }],
    });

    expect(
      await reemplazarHorarios({ ...base, dias: duplicado }, db)
    ).toEqual({ ok: false, code: "DIA_INVALIDO" });
  });

  it("reporta citas futuras fuera de horario sin cancelarlas", async () => {
    await db.insert(citas).values([
      {
        barberiaId: BARBERIA_A,
        barberoId: BARBERO_A1,
        inicio: START_0900,
        fin: "2026-01-15T15:30:00.000Z",
        estado: "confirmada",
      },
      {
        barberiaId: BARBERIA_A,
        barberoId: BARBERO_A1,
        inicio: "2026-01-15T16:00:00.000Z",
        fin: "2026-01-15T16:30:00.000Z",
        estado: "confirmada",
      },
    ]);

    const result = await reemplazarHorarios(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        dias: semana({ 4: [{ inicio: "10:00", fin: "12:00" }] }),
        now: NOW,
      },
      db
    );

    expect(result).toEqual({ ok: true, citasFueraDeHorario: 1 });

    const filas = await db
      .select()
      .from(citas)
      .where(eq(citas.barberoId, BARBERO_A1));
    expect(filas).toHaveLength(2);
    expect(filas.every((fila) => fila.estado === "confirmada")).toBe(true);
  });

  it("aísla horarios entre barberías", async () => {
    expect(
      await reemplazarHorarios(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_B1,
          dias: semana({ 4: [{ inicio: "09:00", fin: "10:00" }] }),
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await listHorariosBarbero(BARBERIA_A, BARBERO_B1, db)
    ).toHaveLength(0);
  });

  it("rechaza copiar horarios a un barbero destino de otra barbería", async () => {
    expect(
      await reemplazarHorarios(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_B1,
          dias: semana({ 4: [{ inicio: "09:00", fin: "10:00" }] }),
          now: NOW,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const destino = await listHorariosBarbero(BARBERIA_B, BARBERO_B1, db);
    expect(destino).toHaveLength(6);
  });

  it("valida la alineación con el paso resuelto del barbero", async () => {
    await db
      .update(barberias)
      .set({ pasoAgendaMin: 15 })
      .where(eq(barberias.id, BARBERIA_A));
    await db
      .update(barberos)
      .set({ pasoAgendaMin: 30 })
      .where(eq(barberos.id, BARBERO_A1));

    const base = {
      context: CONTEXTO_A,
      barberoId: BARBERO_A1,
      now: NOW,
    };

    expect(
      await reemplazarHorarios(
        {
          ...base,
          dias: semana({ 4: [{ inicio: "09:15", fin: "10:00" }] }),
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ALINEADO" });

    expect(
      await reemplazarHorarios(
        {
          ...base,
          dias: semana({ 4: [{ inicio: "09:30", fin: "10:00" }] }),
        },
        db
      )
    ).toEqual({ ok: true, citasFueraDeHorario: 0 });
  });

  it("avisa horarios desalineados al cambiar el paso sin borrar nada", async () => {
    await db
      .update(barberos)
      .set({ pasoAgendaMin: 15 })
      .where(eq(barberos.id, BARBERO_A1));

    const guardado = await reemplazarHorarios(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        dias: semana({ 4: [{ inicio: "10:15", fin: "12:00" }] }),
        now: NOW,
      },
      db
    );
    expect(guardado.ok).toBe(true);

    expect(
      await actualizarBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          nombre: "Barbero A1",
          orden: 1,
          bufferMin: null,
          pasoAgendaMin: 30,
        },
        db
      )
    ).toEqual({
      ok: true,
      barberoId: BARBERO_A1,
      horariosDesalineados: 1,
    });

    const filas = await listHorariosBarbero(BARBERIA_A, BARBERO_A1, db);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      horaInicio: "10:15",
      horaFin: "12:00",
    });
  });

  it("permite al barbero editar sus horarios y rechaza los ajenos", async () => {
    expect(
      await reemplazarHorarios(
        {
          context: CONTEXTO_BARBERO_A,
          barberoId: BARBERO_A1,
          dias: semana(),
        },
        db
      )
    ).toEqual({ ok: true, citasFueraDeHorario: 0 });

    expect(
      await reemplazarHorarios(
        {
          context: CONTEXTO_BARBERO_A,
          barberoId: BARBERO_A2,
          dias: semana(),
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });
});
