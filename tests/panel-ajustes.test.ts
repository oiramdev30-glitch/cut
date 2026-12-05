import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barberias } from "../src/db/schema";
import { actualizarAjustes } from "../src/server/actions/ajustes";
import { getPrimerosPasos } from "../src/server/queries/panel";
import {
  BARBERIA_A,
  BARBERIA_B,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_B,
  CONTEXTO_BARBERO_A,
} from "./helpers/panel-context";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const MISSING_ID = "99999999-9999-4999-8999-999999999999";

function baseInput() {
  return {
    context: CONTEXTO_A,
    nombre: "Barbería Renovada",
    telefono: "33 1234 5678",
    direccion: "Av. Juárez 123",
    pasoAgendaMin: 30,
    antelacionMinMin: 120,
    anticipacionMaxDias: 45,
    bufferMin: 10,
    horasLimiteCancelacion: 24,
  };
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

describe("ajustes del panel", () => {
  it("actualiza los ajustes sin tocar slug ni zona horaria", async () => {
    const result = await actualizarAjustes(baseInput(), db);
    expect(result).toEqual({ ok: true });

    const [barberia] = await db
      .select()
      .from(barberias)
      .where(eq(barberias.id, BARBERIA_A));

    expect(barberia).toMatchObject({
      nombre: "Barbería Renovada",
      telefonoWhatsapp: "+523312345678",
      direccion: "Av. Juárez 123",
      pasoAgendaMin: 30,
      antelacionMinMin: 120,
      anticipacionMaxDias: 45,
      bufferMin: 10,
      horasLimiteCancelacion: 24,
      slug: "barberia-a",
      timezone: "America/Mexico_City",
    });
  });

  it("rechaza teléfono y rangos inválidos", async () => {
    expect(
      await actualizarAjustes({ ...baseInput(), telefono: "abc" }, db)
    ).toEqual({ ok: false, code: "TELEFONO_INVALIDO" });

    expect(
      await actualizarAjustes(
        { ...baseInput(), pasoAgendaMin: 20 },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await actualizarAjustes(
        { ...baseInput(), anticipacionMaxDias: 0 },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await actualizarAjustes({ ...baseInput(), bufferMin: 61 }, db)
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await actualizarAjustes(
        { ...baseInput(), horasLimiteCancelacion: 73 },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await actualizarAjustes(
        { ...baseInput(), antelacionMinMin: -1 },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });
  });

  it("aísla los ajustes entre barberías", async () => {
    const result = await actualizarAjustes(
      {
        context: CONTEXTO_B,
        nombre: "Barbería B nueva",
        telefono: "33 9999 8888",
        direccion: null,
        pasoAgendaMin: 15,
        antelacionMinMin: 30,
        anticipacionMaxDias: 15,
        bufferMin: 5,
        horasLimiteCancelacion: 4,
      },
      db
    );
    expect(result).toEqual({ ok: true });

    const [a] = await db
      .select()
      .from(barberias)
      .where(eq(barberias.id, BARBERIA_A));
    const [b] = await db
      .select()
      .from(barberias)
      .where(eq(barberias.id, BARBERIA_B));

    expect(a).toMatchObject({
      nombre: "Barbería A",
      telefonoWhatsapp: null,
      pasoAgendaMin: 30,
    });
    expect(b).toMatchObject({
      nombre: "Barbería B nueva",
      telefonoWhatsapp: "+523399998888",
      pasoAgendaMin: 15,
    });
  });

  it("rechaza escrituras a usuarios sin rol de dueño", async () => {
    expect(
      await actualizarAjustes(
        { ...baseInput(), context: CONTEXTO_BARBERO_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("calcula los primeros pasos desde la base de datos", async () => {
    expect(await getPrimerosPasos(BARBERIA_A, db)).toEqual({
      tieneServicios: true,
      tieneHorarios: true,
      tieneWhatsapp: false,
      completo: false,
    });

    expect(
      (await actualizarAjustes(baseInput(), db)).ok
    ).toBe(true);

    expect(await getPrimerosPasos(BARBERIA_A, db)).toEqual({
      tieneServicios: true,
      tieneHorarios: true,
      tieneWhatsapp: true,
      completo: true,
    });

    await db.execute(
      sql`UPDATE servicios SET archived_at = now() WHERE barberia_id = ${BARBERIA_A}`
    );

    expect(await getPrimerosPasos(BARBERIA_A, db)).toEqual({
      tieneServicios: false,
      tieneHorarios: true,
      tieneWhatsapp: true,
      completo: false,
    });

    expect(await getPrimerosPasos(MISSING_ID, db)).toBeNull();
  });
});
