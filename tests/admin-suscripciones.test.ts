import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  adminsPlataforma,
  auditoria,
  barberias,
  citas,
  clientes,
  membresias,
  notasAdmin,
  suscripciones,
  usuarios,
} from "../src/db/schema";
import {
  borrarNota,
  cambiarEstadoBarberia,
  cambiarPlan,
  crearBarberiaAdmin,
  crearNota,
  editarNota,
  generarInvitacionDueno,
  registrarPago,
  revocarInvitacionDueno,
} from "../src/server/actions/admin";
import {
  buscarBarberiasAdmin,
  getAdminAlertas,
  getAdminBarberiaDetalle,
  listNotasAdmin,
} from "../src/server/queries/admin";
import {
  BARBERIA_A,
  BARBERIA_B,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const USUARIO_ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const USUARIO_NO_ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const BARBERIA_C = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc";
const CLIENTE_SECRETO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

async function insertarUsuario(
  id: string,
  email: string,
  nombre = "Usuario de prueba"
): Promise<void> {
  await db.insert(usuarios).values({ id, email, nombre });
}

async function insertarSuscripcion(
  barberiaId: string,
  datos: Partial<typeof suscripciones.$inferInsert> = {}
): Promise<void> {
  await db.insert(suscripciones).values({
    barberiaId,
    plan: "prueba",
    pagoEstado: "pendiente",
    ...datos,
  });
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
  await insertarUsuario(USUARIO_ADMIN, "admin@example.com", "Admin");
  await insertarUsuario(USUARIO_NO_ADMIN, "dueno@example.com", "Dueño");
  await db.insert(adminsPlataforma).values({ usuarioId: USUARIO_ADMIN });
  await insertarSuscripcion(BARBERIA_A);
  await insertarSuscripcion(BARBERIA_B);
});

afterAll(async () => {
  await testClient.end();
});

describe("esquema de suscripciones y notas", () => {
  it("crea la suscripción de una barbería nueva en la misma transacción", async () => {
    const result = await crearBarberiaAdmin(
      {
        adminUsuarioId: USUARIO_ADMIN,
        nombre: "Barbería Nueva",
        slug: "barberia-nueva",
      },
      db
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const filas = await db
      .select()
      .from(suscripciones)
      .where(eq(suscripciones.barberiaId, result.barberiaId));
    expect(filas).toHaveLength(1);
    expect(filas[0].plan).toBe("prueba");
    expect(filas[0].pagoEstado).toBe("pendiente");

    const antes = await db.select().from(suscripciones);
    const repetida = await crearBarberiaAdmin(
      {
        adminUsuarioId: USUARIO_ADMIN,
        nombre: "Barbería Repetida",
        slug: "barberia-nueva",
      },
      db
    );
    expect(repetida).toEqual({ ok: false, code: "SLUG_EN_USO" });

    const despues = await db.select().from(suscripciones);
    expect(despues).toHaveLength(antes.length);
  });

  it("el backfill de la migración es idempotente y cubre barberías existentes", async () => {
    await db.insert(barberias).values({
      id: BARBERIA_C,
      nombre: "Barbería C",
      slug: "barberia-c",
      timezone: "America/Mexico_City",
    });

    const migracion = readFileSync(
      "src/db/migrations/0007_smart_nehzno.sql",
      "utf8"
    );
    const coincidencia = migracion.match(
      /INSERT INTO "suscripciones"[\s\S]*?DO NOTHING;/
    );
    expect(coincidencia).not.toBeNull();
    const backfill = coincidencia?.[0] ?? "";

    await testClient.unsafe(backfill);
    await testClient.unsafe(backfill);

    const filas = await db
      .select()
      .from(suscripciones)
      .where(eq(suscripciones.barberiaId, BARBERIA_C));
    expect(filas).toHaveLength(1);
    expect(filas[0].plan).toBe("prueba");

    const todas = await db
      .select()
      .from(suscripciones)
      .where(eq(suscripciones.barberiaId, BARBERIA_A));
    expect(todas).toHaveLength(1);
  });

  it("tiene RLS activado sin políticas en las tablas nuevas", async () => {
    const filas = await testClient.unsafe<{ relname: string; relrowsecurity: boolean }[]>(
      "select relname, relrowsecurity from pg_class where relname in ('suscripciones','notas_admin') order by relname"
    );

    expect(filas.map((fila) => fila.relname)).toEqual([
      "notas_admin",
      "suscripciones",
    ]);
    expect(filas.every((fila) => fila.relrowsecurity)).toBe(true);

    const politicas = await testClient.unsafe<{ total: string }[]>(
      "select count(*)::text as total from pg_policy where polrelid in (select oid from pg_class where relname in ('suscripciones','notas_admin'))"
    );
    expect(politicas[0]?.total).toBe("0");
  });
});

describe("acciones de suscripción", () => {
  it("rechaza a quien no es administrador en cada acción", async () => {
    expect(
      await cambiarPlan(
        { adminUsuarioId: USUARIO_NO_ADMIN, barberiaId: BARBERIA_A, plan: "pro" },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await registrarPago(
        {
          adminUsuarioId: USUARIO_NO_ADMIN,
          barberiaId: BARBERIA_A,
          pagoEstado: "pagado",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await crearNota(
        { adminUsuarioId: USUARIO_NO_ADMIN, barberiaId: BARBERIA_A, texto: "x" },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await editarNota(
        {
          adminUsuarioId: USUARIO_NO_ADMIN,
          barberiaId: BARBERIA_A,
          notaId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9",
          texto: "x",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await borrarNota(
        {
          adminUsuarioId: USUARIO_NO_ADMIN,
          barberiaId: BARBERIA_A,
          notaId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await cambiarEstadoBarberia(
        { adminUsuarioId: USUARIO_NO_ADMIN, barberiaId: BARBERIA_A, activa: false },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await generarInvitacionDueno(
        { adminUsuarioId: USUARIO_NO_ADMIN, barberiaId: BARBERIA_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await revocarInvitacionDueno(
        { adminUsuarioId: USUARIO_NO_ADMIN, barberiaId: BARBERIA_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("registrar pago actualiza estado, monto y vencimiento", async () => {
    const result = await registrarPago(
      {
        adminUsuarioId: USUARIO_ADMIN,
        barberiaId: BARBERIA_A,
        pagoEstado: "pagado",
        montoCentavos: 29900,
        venceAt: "2026-12-31",
      },
      db
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.venceAt).toBe("2026-12-31T23:59:59.000Z");

    const [fila] = await db
      .select()
      .from(suscripciones)
      .where(eq(suscripciones.barberiaId, BARBERIA_A));
    expect(fila.pagoEstado).toBe("pagado");
    expect(fila.montoCentavos).toBe(29900);
    expect(new Date(fila.venceAt ?? "").toISOString()).toBe(
      "2026-12-31T23:59:59.000Z"
    );

    const movimientos = await db
      .select()
      .from(auditoria)
      .where(eq(auditoria.accion, "suscripcion.registrar_pago"));
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0].detalle).toEqual({
      pagoEstado: "pagado",
      montoCentavos: 29900,
      venceAt: "2026-12-31T23:59:59.000Z",
    });
  });

  it("valida planes, pagos y montos", async () => {
    expect(
      await cambiarPlan(
        {
          adminUsuarioId: USUARIO_ADMIN,
          barberiaId: BARBERIA_A,
          plan: "oro" as unknown as "pro",
        },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await registrarPago(
        {
          adminUsuarioId: USUARIO_ADMIN,
          barberiaId: BARBERIA_A,
          pagoEstado: "pagado" as const,
          montoCentavos: -1,
        },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await registrarPago(
        {
          adminUsuarioId: USUARIO_ADMIN,
          barberiaId: BARBERIA_A,
          pagoEstado: "pagado" as const,
          venceAt: "no-es-fecha",
        },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });
  });

  it("cambiar plan deja registro de auditoría", async () => {
    const result = await cambiarPlan(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A, plan: "pro" },
      db
    );
    expect(result).toEqual({ ok: true, plan: "pro" });

    const [fila] = await db
      .select()
      .from(suscripciones)
      .where(eq(suscripciones.barberiaId, BARBERIA_A));
    expect(fila.plan).toBe("pro");

    const [movimiento] = await db
      .select()
      .from(auditoria)
      .where(eq(auditoria.accion, "suscripcion.cambiar_plan"));
    expect(movimiento.detalle).toEqual({ plan: "pro" });
  });
});

describe("filtros y búsqueda de barberías", () => {
  it("filtra por texto, estado, plan, vencimiento e inactividad con paginación", async () => {
    const now = new Date("2026-01-20T12:00:00.000Z");
    const tresDias = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const ayer = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    await db
      .update(suscripciones)
      .set({ plan: "basico", venceAt: tresDias.toISOString() })
      .where(eq(suscripciones.barberiaId, BARBERIA_A));
    await db
      .update(suscripciones)
      .set({ plan: "pro", venceAt: ayer.toISOString() })
      .where(eq(suscripciones.barberiaId, BARBERIA_B));

    await db.insert(membresias).values({
      barberiaId: BARBERIA_B,
      usuarioId: USUARIO_NO_ADMIN,
      rol: 0,
    });
    await db.insert(barberias).values({
      id: BARBERIA_C,
      nombre: "Barbería C",
      slug: "barberia-c",
      timezone: "America/Mexico_City",
      activa: false,
    });
    await insertarSuscripcion(BARBERIA_C);

    const todos = await buscarBarberiasAdmin(USUARIO_ADMIN, db, {}, now);
    expect(todos?.total).toBe(3);

    const porNombre = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { texto: "barbería b" },
      now
    );
    expect(porNombre?.items.map((fila) => fila.id)).toEqual([BARBERIA_B]);

    const porSlug = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { texto: "barberia-a" },
      now
    );
    expect(porSlug?.items.map((fila) => fila.id)).toEqual([BARBERIA_A]);

    const activas = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { estado: "activa" },
      now
    );
    expect(activas?.items.map((fila) => fila.id)).toEqual([BARBERIA_B]);

    const pendientes = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { estado: "pendiente" },
      now
    );
    expect(pendientes?.items.map((fila) => fila.id)).toEqual([BARBERIA_A]);

    const suspendidas = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { estado: "suspendida" },
      now
    );
    expect(suspendidas?.items.map((fila) => fila.id)).toEqual([BARBERIA_C]);

    const pro = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { plan: "pro" },
      now
    );
    expect(pro?.items.map((fila) => fila.id)).toEqual([BARBERIA_B]);

    const vencidas = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { vencidas: true },
      now
    );
    expect(vencidas?.items.map((fila) => fila.id)).toEqual([BARBERIA_B]);

    const porVencer = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { porVencer: true },
      now
    );
    expect(porVencer?.items.map((fila) => fila.id)).toEqual([BARBERIA_A]);

    const pagina1 = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { page: 1, pageSize: 1 },
      now
    );
    const pagina2 = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { page: 2, pageSize: 1 },
      now
    );
    expect(pagina1?.total).toBe(3);
    expect(pagina1?.items).toHaveLength(1);
    expect(pagina2?.items).toHaveLength(1);
    expect(pagina1?.items[0].id).not.toBe(pagina2?.items[0].id);
  });

  it("calcula la última actividad y las inactivas sin datos inventados", async () => {
    const now = new Date();
    const reciente = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
    const antigua = new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000);

    await db.insert(citas).values([
      {
        barberiaId: BARBERIA_A,
        inicio: antigua.toISOString(),
        fin: new Date(antigua.getTime() + 30 * 60 * 1000).toISOString(),
        estado: "confirmada",
      },
      {
        barberiaId: BARBERIA_B,
        inicio: reciente.toISOString(),
        fin: new Date(reciente.getTime() + 30 * 60 * 1000).toISOString(),
        estado: "confirmada",
      },
    ]);
    await db.insert(membresias).values({
      barberiaId: BARBERIA_B,
      usuarioId: USUARIO_NO_ADMIN,
      rol: 0,
    });

    const detalleA = await getAdminBarberiaDetalle(
      USUARIO_ADMIN,
      BARBERIA_A,
      db,
      now
    );
    expect(detalleA?.ultimaActividad).not.toBeNull();
    expect(
      Math.abs(
        new Date(detalleA?.ultimaActividad ?? "").getTime() - antigua.getTime()
      )
    ).toBeLessThan(1000);

    const detalleB = await getAdminBarberiaDetalle(
      USUARIO_ADMIN,
      BARBERIA_B,
      db,
      now
    );
    expect(detalleB?.ultimaActividad).not.toBeNull();

    const inactivas = await buscarBarberiasAdmin(
      USUARIO_ADMIN,
      db,
      { inactivas: true },
      now
    );
    expect(inactivas?.items.map((fila) => fila.id)).toEqual([BARBERIA_A]);

    const alertas = await getAdminAlertas(USUARIO_ADMIN, db, now);
    expect(alertas).toEqual({ porVencer: 0, vencidas: 0, inactivas: 1 });
  });

  it("una suscripción vencida no suspende la barbería", async () => {
    const now = new Date("2026-01-20T12:00:00.000Z");
    await db
      .update(suscripciones)
      .set({ venceAt: "2026-01-01T00:00:00.000Z" })
      .where(eq(suscripciones.barberiaId, BARBERIA_A));

    const alertas = await getAdminAlertas(USUARIO_ADMIN, db, now);
    expect(alertas?.vencidas).toBe(1);

    const [barberia] = await db
      .select()
      .from(barberias)
      .where(eq(barberias.id, BARBERIA_A));
    expect(barberia.activa).toBe(true);

    const detalle = await getAdminBarberiaDetalle(
      USUARIO_ADMIN,
      BARBERIA_A,
      db,
      now
    );
    expect(detalle?.estado).toBe("pendiente");
    expect(detalle?.activa).toBe(true);
  });
});

describe("notas internas", () => {
  it("crea, edita y borra notas con auditoría sin contenido", async () => {
    const secreto = "Texto confidencial que no debe ir a auditoría";

    const creada = await crearNota(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A, texto: secreto },
      db
    );
    expect(creada.ok).toBe(true);
    if (!creada.ok) {
      return;
    }

    const [fila] = await db
      .select()
      .from(notasAdmin)
      .where(eq(notasAdmin.id, creada.notaId));
    expect(fila.texto).toBe(secreto);
    expect(fila.creadaPor).toBe(USUARIO_ADMIN);

    const notasA = await listNotasAdmin(USUARIO_ADMIN, BARBERIA_A, db);
    const notasB = await listNotasAdmin(USUARIO_ADMIN, BARBERIA_B, db);
    expect(notasA?.map((nota) => nota.id)).toContain(creada.notaId);
    expect(notasB ?? []).toHaveLength(0);

    const editada = await editarNota(
      {
        adminUsuarioId: USUARIO_ADMIN,
        barberiaId: BARBERIA_A,
        notaId: creada.notaId,
        texto: "Nota actualizada",
      },
      db
    );
    expect(editada.ok).toBe(true);

    const ajena = await editarNota(
      {
        adminUsuarioId: USUARIO_ADMIN,
        barberiaId: BARBERIA_B,
        notaId: creada.notaId,
        texto: "Intento ajeno",
      },
      db
    );
    expect(ajena).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const borradoAjeno = await borrarNota(
      {
        adminUsuarioId: USUARIO_ADMIN,
        barberiaId: BARBERIA_B,
        notaId: creada.notaId,
      },
      db
    );
    expect(borradoAjeno).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const borrada = await borrarNota(
      {
        adminUsuarioId: USUARIO_ADMIN,
        barberiaId: BARBERIA_A,
        notaId: creada.notaId,
      },
      db
    );
    expect(borrada.ok).toBe(true);

    const restantes = await db
      .select()
      .from(notasAdmin)
      .where(eq(notasAdmin.id, creada.notaId));
    expect(restantes).toHaveLength(0);

    const movimientos = await db
      .select()
      .from(auditoria)
      .where(eq(auditoria.barberiaId, BARBERIA_A));
    const acciones = movimientos.map((fila) => fila.accion).sort();
    expect(acciones).toEqual(["nota.borrar", "nota.crear", "nota.editar"]);

    const serializado = JSON.stringify(movimientos);
    expect(serializado).not.toContain(secreto);
    expect(serializado).not.toContain("Nota actualizada");
    for (const movimiento of movimientos) {
      expect(Object.keys(movimiento.detalle)).toEqual(["notaId"]);
    }
  });

  it("valida el texto y el administrador", async () => {
    expect(
      await crearNota(
        { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A, texto: "   " },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await crearNota(
        {
          adminUsuarioId: USUARIO_ADMIN,
          barberiaId: BARBERIA_A,
          texto: "x".repeat(2001),
        },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });
  });
});

describe("administración no expone datos de clientes", () => {
  it("ninguna consulta de administración devuelve nombre ni teléfono del cliente", async () => {
    await db.insert(clientes).values({
      id: CLIENTE_SECRETO,
      barberiaId: BARBERIA_B,
      nombre: "Cliente Privado",
      telefonoE164: "+525512345678",
    });
    await db.insert(citas).values({
      barberiaId: BARBERIA_B,
      clienteId: CLIENTE_SECRETO,
      inicio: "2026-01-19T15:00:00.000Z",
      fin: "2026-01-19T15:30:00.000Z",
      estado: "confirmada",
    });

    const [pagina, detalle, alertas, notas] = await Promise.all([
      buscarBarberiasAdmin(USUARIO_ADMIN, db),
      getAdminBarberiaDetalle(USUARIO_ADMIN, BARBERIA_B, db),
      getAdminAlertas(USUARIO_ADMIN, db),
      listNotasAdmin(USUARIO_ADMIN, BARBERIA_B, db),
    ]);

    const serializado = JSON.stringify({ pagina, detalle, alertas, notas });
    expect(serializado).not.toContain("Cliente Privado");
    expect(serializado).not.toContain("+525512345678");
    expect(serializado).not.toContain(CLIENTE_SECRETO);

    const claves = Object.keys(detalle ?? {});
    expect(claves).not.toContain("clienteNombre");
    expect(claves).not.toContain("clienteTelefono");
    expect(claves).not.toContain("clientes");
  });

  it("las consultas de detalle y listas rechazan a quien no es admin", async () => {
    expect(
      await buscarBarberiasAdmin(USUARIO_NO_ADMIN, db)
    ).toBeNull();
    expect(
      await getAdminBarberiaDetalle(USUARIO_NO_ADMIN, BARBERIA_A, db)
    ).toBeNull();
    expect(await getAdminAlertas(USUARIO_NO_ADMIN, db)).toBeNull();
    expect(
      await listNotasAdmin(USUARIO_NO_ADMIN, BARBERIA_A, db)
    ).toBeNull();
  });
});
