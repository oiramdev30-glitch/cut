import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { barbero_servicios, barberos, citas } from "../src/db/schema";
import {
  actualizarBarbero,
  alternarBarberoActivo,
  archivarBarbero,
  asignarServiciosBarbero,
  crearBarbero,
  restaurarBarbero,
} from "../src/server/actions/barberos";
import { getServicioForBarber } from "../src/server/queries/catalog";
import { listBarberosPanel } from "../src/server/queries/panel";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  BARBERO_A2,
  BARBERO_B1,
  NOW,
  SERVICIO_BARBA_A,
  SERVICIO_CORTE_A,
  SERVICIO_CORTE_B,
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

describe("barberos del panel", () => {
  it("crea y edita un barbero", async () => {
    const created = await crearBarbero(
      { context: CONTEXTO_A, nombre: "Nuevo barbero", orden: 5 },
      db
    );

    if (!created.ok) {
      throw new Error(`Se esperaba éxito, se recibió ${created.code}`);
    }

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, created.barberoId));
    expect(barbero).toMatchObject({
      barberiaId: BARBERIA_A,
      nombre: "Nuevo barbero",
      orden: 5,
      activo: true,
    });

    const updated = await actualizarBarbero(
      {
        context: CONTEXTO_A,
        barberoId: created.barberoId,
        nombre: "Renombrado",
        orden: 9,
      },
      db
    );
    expect(updated.ok).toBe(true);

    const [after] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, created.barberoId));
    expect(after).toMatchObject({ nombre: "Renombrado", orden: 9 });
  });

  it("impide dejar la barbería sin barberos activos", async () => {
    expect(
      (
        await archivarBarbero(
          { context: CONTEXTO_A, barberoId: BARBERO_A2, now: NOW },
          db
        )
      ).ok
    ).toBe(true);

    expect(
      await alternarBarberoActivo(
        { context: CONTEXTO_A, barberoId: BARBERO_A1, now: NOW },
        db
      )
    ).toEqual({ ok: false, code: "ULTIMO_BARBERO" });

    expect(
      await archivarBarbero(
        { context: CONTEXTO_A, barberoId: BARBERO_A1, now: NOW },
        db
      )
    ).toEqual({ ok: false, code: "ULTIMO_BARBERO" });
  });

  it("no permite desactivar o archivar con citas futuras confirmadas", async () => {
    await db.insert(citas).values({
      barberiaId: BARBERIA_A,
      barberoId: BARBERO_A1,
      inicio: START_0900,
      fin: "2026-01-15T15:30:00.000Z",
      estado: "confirmada",
    });

    expect(
      await alternarBarberoActivo(
        { context: CONTEXTO_A, barberoId: BARBERO_A1, now: NOW },
        db
      )
    ).toEqual({
      ok: false,
      code: "TIENE_CITAS_FUTURAS",
      count: 1,
    });

    expect(
      await archivarBarbero(
        { context: CONTEXTO_A, barberoId: BARBERO_A1, now: NOW },
        db
      )
    ).toEqual({
      ok: false,
      code: "TIENE_CITAS_FUTURAS",
      count: 1,
    });
  });

  it("archiva y restaura conservando el histórico", async () => {
    const archived = await archivarBarbero(
      { context: CONTEXTO_A, barberoId: BARBERO_A2, now: NOW },
      db
    );
    expect(archived.ok).toBe(true);

    let [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A2));
    expect(barbero.archivedAt).not.toBeNull();
    expect(barbero.activo).toBe(false);

    expect(
      (
        await restaurarBarbero(
          { context: CONTEXTO_A, barberoId: BARBERO_A2 },
          db
        )
      ).ok
    ).toBe(true);

    [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, BARBERO_A2));
    expect(barbero.archivedAt).toBeNull();
    expect(barbero.activo).toBe(true);
  });

  it("reemplaza servicios asignados y valida overrides", async () => {
    const result = await asignarServiciosBarbero(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        servicios: [
          {
            servicioId: SERVICIO_CORTE_A,
            duracionMinOverride: 60,
            precioCentavosOverride: 20000,
          },
        ],
      },
      db
    );
    expect(result).toEqual({ ok: true });

    const asignaciones = await db
      .select()
      .from(barbero_servicios)
      .where(eq(barbero_servicios.barberoId, BARBERO_A1));
    expect(asignaciones).toHaveLength(1);
    expect(asignaciones[0]).toMatchObject({
      servicioId: SERVICIO_CORTE_A,
      duracionMinOverride: 60,
      precioCentavosOverride: 20000,
    });

    const efectivo = await getServicioForBarber(
      BARBERIA_A,
      BARBERO_A1,
      SERVICIO_CORTE_A,
      db
    );
    expect(efectivo).toMatchObject({
      duracionMin: 60,
      precioCentavos: 20000,
    });

    expect(
      await asignarServiciosBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          servicios: [{ servicioId: SERVICIO_CORTE_A, duracionMinOverride: 20 }],
        },
        db
      )
    ).toEqual({ ok: false, code: "DURACION_INVALIDA" });

    expect(
      await asignarServiciosBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          servicios: [
            { servicioId: SERVICIO_CORTE_A, precioCentavosOverride: -1 },
          ],
        },
        db
      )
    ).toEqual({ ok: false, code: "PRECIO_INVALIDO" });

    expect(
      await asignarServiciosBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          servicios: [{ servicioId: SERVICIO_CORTE_B }],
        },
        db
      )
    ).toEqual({ ok: false, code: "SERVICIO_INVALIDO" });

    await db.execute(
      sql`UPDATE servicios SET archived_at = now() WHERE id = ${SERVICIO_BARBA_A}`
    );

    expect(
      await asignarServiciosBarbero(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_A1,
          servicios: [{ servicioId: SERVICIO_BARBA_A }],
        },
        db
      )
    ).toEqual({ ok: false, code: "SERVICIO_INVALIDO" });

    expect(
      await asignarServiciosBarbero(
        { context: CONTEXTO_A, barberoId: BARBERO_A1, servicios: [] },
        db
      )
    ).toEqual({ ok: true });

    const vacias = await db
      .select()
      .from(barbero_servicios)
      .where(eq(barbero_servicios.barberoId, BARBERO_A1));
    expect(vacias).toHaveLength(0);
  });

  it("aísla barberos y asignaciones entre barberías", async () => {
    expect(
      await actualizarBarbero(
        {
          context: CONTEXTO_B,
          barberoId: BARBERO_A1,
          nombre: "Ajeno",
          orden: 1,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await archivarBarbero(
        { context: CONTEXTO_B, barberoId: BARBERO_A1, now: NOW },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await alternarBarberoActivo(
        { context: CONTEXTO_B, barberoId: BARBERO_A1, now: NOW },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await restaurarBarbero(
        { context: CONTEXTO_B, barberoId: BARBERO_A1 },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await asignarServiciosBarbero(
        {
          context: CONTEXTO_B,
          barberoId: BARBERO_A1,
          servicios: [{ servicioId: SERVICIO_CORTE_B }],
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const [sinCambios] = await db
      .select()
      .from(barberos)
      .where(
        and(eq(barberos.id, BARBERO_A1), eq(barberos.barberiaId, BARBERIA_A))
      );
    expect(sinCambios.nombre).toBe("Barbero A1");

    const [otroTenant] = await db
      .select()
      .from(barberos)
      .where(
        and(eq(barberos.id, BARBERO_B1), eq(barberos.barberiaId, BARBERIA_B))
      );
    expect(otroTenant).toBeDefined();

    const barberosA = await listBarberosPanel(BARBERIA_A, db);
    expect(barberosA.every((barbero) => barbero.barberiaId === BARBERIA_A)).toBe(
      true
    );
    expect(barberosA.map((barbero) => barbero.id)).not.toContain(BARBERO_B1);
  });

  it("rechaza escrituras a usuarios sin rol de dueño", async () => {
    expect(
      await crearBarbero(
        { context: CONTEXTO_BARBERO_A, nombre: "No permitido", orden: 1 },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });
});
