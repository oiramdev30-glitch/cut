import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  barbero_servicios,
  cita_servicios,
  servicios,
} from "../src/db/schema";
import { createBooking } from "../src/server/actions";
import {
  actualizarServicio,
  alternarServicioActivo,
  archivarServicio,
  crearServicio,
  restaurarServicio,
} from "../src/server/actions/servicios";
import { listServicios } from "../src/server/queries/catalog";
import { listServiciosPanel } from "../src/server/queries/panel";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  BARBERO_A2,
  BARBERO_B1,
  NOW,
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

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

describe("servicios del panel", () => {
  it("crea un servicio y lo asigna a los barberos activos", async () => {
    const result = await crearServicio(
      {
        context: CONTEXTO_A,
        nombre: "Corte premium",
        duracionMin: 60,
        precio: "250.50",
        orden: 4,
      },
      db
    );

    if (!result.ok) {
      throw new Error(`Se esperaba éxito, se recibió ${result.code}`);
    }

    const [servicio] = await db
      .select()
      .from(servicios)
      .where(eq(servicios.id, result.servicioId));

    expect(servicio).toMatchObject({
      barberiaId: BARBERIA_A,
      nombre: "Corte premium",
      duracionMin: 60,
      precioCentavos: 25050,
      orden: 4,
      activo: true,
      archivedAt: null,
    });

    const asignados = await db
      .select({ barberoId: barbero_servicios.barberoId })
      .from(barbero_servicios)
      .where(eq(barbero_servicios.servicioId, result.servicioId));

    expect(asignados.map((row) => row.barberoId).sort()).toEqual(
      [BARBERO_A1, BARBERO_A2].sort()
    );
    expect(asignados.some((row) => row.barberoId === BARBERO_B1)).toBe(false);
  });

  it("excluye a los barberos inactivos de la asignación automática", async () => {
    await db.execute(
      sql`UPDATE barberos SET activo = false WHERE id = ${BARBERO_A2}`
    );

    const result = await crearServicio(
      {
        context: CONTEXTO_A,
        nombre: "Nuevo",
        duracionMin: 30,
        precio: "100",
      },
      db
    );

    if (!result.ok) {
      throw new Error(`Se esperaba éxito, se recibió ${result.code}`);
    }

    const asignados = await db
      .select({ barberoId: barbero_servicios.barberoId })
      .from(barbero_servicios)
      .where(eq(barbero_servicios.servicioId, result.servicioId));

    expect(asignados.map((row) => row.barberoId)).toEqual([BARBERO_A1]);
  });

  it("rechaza duración, precio y datos inválidos", async () => {
    expect(
      await crearServicio(
        {
          context: CONTEXTO_A,
          nombre: "Invalido",
          duracionMin: 20,
          precio: "100",
        },
        db
      )
    ).toEqual({ ok: false, code: "DURACION_INVALIDA" });

    expect(
      await crearServicio(
        {
          context: CONTEXTO_A,
          nombre: "Invalido",
          duracionMin: 30,
          precio: "-10",
        },
        db
      )
    ).toEqual({ ok: false, code: "PRECIO_INVALIDO" });

    expect(
      await crearServicio(
        {
          context: CONTEXTO_A,
          nombre: "   ",
          duracionMin: 30,
          precio: "100",
        },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });
  });

  it("editar un servicio no altera los snapshots de citas existentes", async () => {
    const booking = await createBooking(
      {
        slug: "barberia-a",
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        start: START_0900,
        nombre: "Cliente",
        telefono: "33 1234 5678",
        origen: "web",
        now: NOW,
      },
      db
    );

    if (!booking.ok) {
      throw new Error(`Se esperaba reserva, se recibió ${booking.code}`);
    }

    const result = await actualizarServicio(
      {
        context: CONTEXTO_A,
        servicioId: SERVICIO_CORTE_A,
        nombre: "Corte premium",
        duracionMin: 60,
        precio: "200",
        orden: 1,
      },
      db
    );
    expect(result.ok).toBe(true);

    const [servicio] = await db
      .select()
      .from(servicios)
      .where(eq(servicios.id, SERVICIO_CORTE_A));
    expect(servicio).toMatchObject({
      nombre: "Corte premium",
      duracionMin: 60,
      precioCentavos: 20000,
    });

    const [snapshot] = await db
      .select()
      .from(cita_servicios)
      .where(eq(cita_servicios.citaId, booking.citaId));

    expect(snapshot).toMatchObject({
      nombre: "Corte",
      duracionMin: 30,
      precioCentavos: 15000,
    });
  });

  it("desactiva, archiva y restaura sin borrar físicamente", async () => {
    expect(
      (await alternarServicioActivo(
        { context: CONTEXTO_A, servicioId: SERVICIO_CORTE_A },
        db
      )).ok
    ).toBe(true);

    let [servicio] = await db
      .select()
      .from(servicios)
      .where(eq(servicios.id, SERVICIO_CORTE_A));
    expect(servicio.activo).toBe(false);

    expect(
      (
        await archivarServicio(
          { context: CONTEXTO_A, servicioId: SERVICIO_CORTE_A },
          db
        )
      ).ok
    ).toBe(true);

    [servicio] = await db
      .select()
      .from(servicios)
      .where(eq(servicios.id, SERVICIO_CORTE_A));
    expect(servicio.archivedAt).not.toBeNull();
    expect(servicio.activo).toBe(false);

    const publicos = await listServicios(BARBERIA_A, db);
    expect(publicos.map((row) => row.id)).not.toContain(SERVICIO_CORTE_A);

    expect(
      (
        await restaurarServicio(
          { context: CONTEXTO_A, servicioId: SERVICIO_CORTE_A },
          db
        )
      ).ok
    ).toBe(true);

    [servicio] = await db
      .select()
      .from(servicios)
      .where(eq(servicios.id, SERVICIO_CORTE_A));
    expect(servicio.archivedAt).toBeNull();
    expect(servicio.activo).toBe(true);
  });

  it("aísla servicios entre barberías", async () => {
    expect(
      await actualizarServicio(
        {
          context: CONTEXTO_B,
          servicioId: SERVICIO_CORTE_A,
          nombre: "Ajeno",
          duracionMin: 30,
          precio: "1",
          orden: 1,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await archivarServicio(
        { context: CONTEXTO_B, servicioId: SERVICIO_CORTE_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await alternarServicioActivo(
        { context: CONTEXTO_B, servicioId: SERVICIO_CORTE_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await restaurarServicio(
        { context: CONTEXTO_B, servicioId: SERVICIO_CORTE_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const [ajeno] = await db
      .select()
      .from(servicios)
      .where(eq(servicios.id, SERVICIO_CORTE_A));
    expect(ajeno).toMatchObject({
      barberiaId: BARBERIA_A,
      activo: true,
      archivedAt: null,
    });

    const listaB = await listServiciosPanel(BARBERIA_B, db);
    expect(listaB.every((row) => row.barberiaId === BARBERIA_B)).toBe(true);
    expect(listaB.map((row) => row.id)).not.toContain(SERVICIO_CORTE_A);
  });

  it("rechaza escrituras a usuarios sin rol de dueño", async () => {
    expect(
      await crearServicio(
        {
          context: CONTEXTO_BARBERO_A,
          nombre: "No permitido",
          duracionMin: 30,
          precio: "100",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await archivarServicio(
        { context: CONTEXTO_BARBERO_A, servicioId: SERVICIO_CORTE_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });
});
