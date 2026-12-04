import {
  barbero_servicios,
  barberias,
  barberos,
  horarios_trabajo,
  servicios,
} from "../../src/db/schema";
import { testDb } from "./test-db";

export const BARBERIA_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const BARBERIA_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

export const BARBERO_A1 = "11111111-1111-4111-8111-111111111111";
export const BARBERO_A2 = "22222222-2222-4222-8222-222222222222";
export const BARBERO_B1 = "77777777-7777-4777-8777-777777777777";

export const SERVICIO_CORTE_A = "55555555-5555-4555-8555-555555555551";
export const SERVICIO_BARBA_A = "55555555-5555-4555-8555-555555555552";
export const SERVICIO_COMBO_A = "55555555-5555-4555-8555-555555555553";
export const SERVICIO_CORTE_B = "55555555-5555-4555-8555-555555555554";

export const DATE = "2026-01-15";
export const NOW = new Date("2026-01-15T12:00:00.000Z");
export const START_0900 = "2026-01-15T15:00:00.000Z";
export const START_0915 = "2026-01-15T15:15:00.000Z";
export const START_1000 = "2026-01-15T16:00:00.000Z";
export const START_1100 = "2026-01-15T17:00:00.000Z";
export const START_1200 = "2026-01-15T18:00:00.000Z";

export async function seedServerFixtures(): Promise<void> {
  await testDb.insert(barberias).values([
    {
      id: BARBERIA_A,
      nombre: "Barbería A",
      slug: "barberia-a",
      timezone: "America/Mexico_City",
      pasoAgendaMin: 30,
      antelacionMinMin: 0,
      anticipacionMaxDias: 30,
      horasLimiteCancelacion: 2,
      bufferMin: 0,
    },
    {
      id: BARBERIA_B,
      nombre: "Barbería B",
      slug: "barberia-b",
      timezone: "America/Mexico_City",
      pasoAgendaMin: 30,
      antelacionMinMin: 0,
      anticipacionMaxDias: 30,
      horasLimiteCancelacion: 2,
      bufferMin: 0,
    },
  ]);

  await testDb.insert(barberos).values([
    {
      id: BARBERO_A1,
      barberiaId: BARBERIA_A,
      nombre: "Barbero A1",
      orden: 1,
    },
    {
      id: BARBERO_A2,
      barberiaId: BARBERIA_A,
      nombre: "Barbero A2",
      orden: 2,
    },
    {
      id: BARBERO_B1,
      barberiaId: BARBERIA_B,
      nombre: "Barbero B1",
      orden: 1,
    },
  ]);

  await testDb.insert(servicios).values([
    {
      id: SERVICIO_CORTE_A,
      barberiaId: BARBERIA_A,
      nombre: "Corte",
      duracionMin: 30,
      precioCentavos: 15000,
      orden: 1,
    },
    {
      id: SERVICIO_BARBA_A,
      barberiaId: BARBERIA_A,
      nombre: "Barba",
      duracionMin: 20,
      precioCentavos: 8000,
      orden: 2,
    },
    {
      id: SERVICIO_COMBO_A,
      barberiaId: BARBERIA_A,
      nombre: "Corte + Barba",
      duracionMin: 45,
      precioCentavos: 20000,
      orden: 3,
    },
    {
      id: SERVICIO_CORTE_B,
      barberiaId: BARBERIA_B,
      nombre: "Corte",
      duracionMin: 30,
      precioCentavos: 15000,
      orden: 1,
    },
  ]);

  await testDb.insert(barbero_servicios).values([
    { barberoId: BARBERO_A1, servicioId: SERVICIO_CORTE_A },
    { barberoId: BARBERO_A1, servicioId: SERVICIO_BARBA_A },
    { barberoId: BARBERO_A1, servicioId: SERVICIO_COMBO_A },
    {
      barberoId: BARBERO_A2,
      servicioId: SERVICIO_CORTE_A,
      duracionMinOverride: 60,
      precioCentavosOverride: 18000,
    },
    { barberoId: BARBERO_A2, servicioId: SERVICIO_BARBA_A },
    { barberoId: BARBERO_A2, servicioId: SERVICIO_COMBO_A },
    { barberoId: BARBERO_B1, servicioId: SERVICIO_CORTE_B },
  ]);

  const horarios: (typeof horarios_trabajo.$inferInsert)[] = [];

  for (const barbero of [
    { id: BARBERO_A1, barberiaId: BARBERIA_A },
    { id: BARBERO_A2, barberiaId: BARBERIA_A },
    { id: BARBERO_B1, barberiaId: BARBERIA_B },
  ]) {
    for (let diaSemana = 1; diaSemana <= 6; diaSemana += 1) {
      horarios.push({
        barberiaId: barbero.barberiaId,
        barberoId: barbero.id,
        diaSemana,
        horaInicio: "09:00",
        horaFin: "18:00",
      });
    }
  }

  await testDb.insert(horarios_trabajo).values(horarios);
}
