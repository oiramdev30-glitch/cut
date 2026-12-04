import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createBooking } from "../src/server/actions";
import {
  getCitaByTokenHash,
  getCitaByTokenHashGlobal,
} from "../src/server/queries";
import { hashToken } from "../src/server/tokens";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  NOW,
  SERVICIO_CORTE_A,
  START_1000,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import { testClient, testDb, truncateAll } from "./helpers/test-db";

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

async function crearCita() {
  const result = await createBooking(
    {
      slug: "barberia-a",
      servicioId: SERVICIO_CORTE_A,
      barberoId: BARBERO_A1,
      start: START_1000,
      nombre: "Ana",
      telefono: "3312345678",
      origen: "web",
      now: NOW,
    },
    testDb
  );

  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error("No se pudo crear la cita de prueba");
  }

  return result;
}

describe("consultas de citas por token", () => {
  it("encuentra la cita dentro de la barbería correcta", async () => {
    const created = await crearCita();
    const cita = await getCitaByTokenHash(
      BARBERIA_A,
      hashToken(created.token),
      testDb
    );

    expect(cita).not.toBeNull();
    expect(cita?.id).toBe(created.citaId);
    expect(cita?.barberiaSlug).toBe("barberia-a");
    expect(cita?.servicioNombre).toBe("Corte");
    expect(cita?.barberoNombre).toBe("Barbero A1");
    expect(cita?.timezone).toBe("America/Mexico_City");
    expect(cita?.totalCentavos).toBe(15000);
  });

  it("no filtra citas entre barberías", async () => {
    const created = await crearCita();
    const cita = await getCitaByTokenHash(
      BARBERIA_B,
      hashToken(created.token),
      testDb
    );

    expect(cita).toBeNull();
  });

  it("encuentra la cita por token sin conocer la barbería", async () => {
    const created = await crearCita();
    const cita = await getCitaByTokenHashGlobal(
      hashToken(created.token),
      testDb
    );

    expect(cita?.id).toBe(created.citaId);
    expect(cita?.barberiaId).toBe(BARBERIA_A);
  });

  it("regresa null para un token desconocido", async () => {
    expect(
      await getCitaByTokenHashGlobal(hashToken("token-invalido"), testDb)
    ).toBeNull();
  });
});
