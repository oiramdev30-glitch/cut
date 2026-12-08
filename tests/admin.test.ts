import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  adminsPlataforma,
  auditoria,
  barberias,
  barberos,
  citas,
  clientes,
  invitaciones,
  membresias,
  usuarios,
} from "../src/db/schema";
import { esAdminPlataforma } from "../src/server/admin";
import {
  cambiarEstadoBarberia,
  crearBarberiaAdmin,
  generarInvitacionDueno,
  revocarInvitacionDueno,
} from "../src/server/actions/admin";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";
import { hashToken } from "../src/server/tokens";

const USUARIO_ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const USUARIO_NO_ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const USUARIO_INVITADO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";

async function insertarUsuario(
  id: string,
  email: string,
  nombre = "Usuario de prueba"
): Promise<void> {
  await db.insert(usuarios).values({ id, email, nombre });
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
  await insertarUsuario(USUARIO_ADMIN, "admin@example.com", "Admin");
  await insertarUsuario(USUARIO_NO_ADMIN, "dueno@example.com", "Dueño");
  await insertarUsuario(USUARIO_INVITADO, "invitado@example.com", "Invitado");
  await db.insert(adminsPlataforma).values({ usuarioId: USUARIO_ADMIN });
});

afterAll(async () => {
  await testClient.end();
});

describe("administradores de plataforma", () => {
  it("reconoce solo a los usuarios registrados como admin", async () => {
    expect(await esAdminPlataforma(USUARIO_ADMIN, db)).toBe(true);
    expect(await esAdminPlataforma(USUARIO_NO_ADMIN, db)).toBe(false);
    expect(await esAdminPlataforma(USUARIO_INVITADO, db)).toBe(false);
  });

  it("no revela la lista a un usuario que no es admin", async () => {
    const { listBarberiasAdmin } = await import("../src/server/queries/admin");
    expect(await listBarberiasAdmin(USUARIO_NO_ADMIN, db)).toBeNull();
  });
});

describe("crear barbería desde administración", () => {
  it("crea la barbería, el barbero inicial y la invitación del dueño", async () => {
    const result = await crearBarberiaAdmin(
      {
        adminUsuarioId: USUARIO_ADMIN,
        nombre: "Barbería Nueva",
        slug: "barberia-nueva",
        telefono: "33 1234 5678",
      },
      db
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const [barberia] = await db
      .select()
      .from(barberias)
      .where(eq(barberias.id, result.barberiaId));
    expect(barberia.slug).toBe("barberia-nueva");
    expect(barberia.telefonoWhatsapp).toBe("+523312345678");
    expect(barberia.activa).toBe(true);

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.barberiaId, result.barberiaId));
    expect(barbero.nombre).toBe("Barbería Nueva");
    expect(barbero.usuarioId).toBeNull();

    const [invitacion] = await db
      .select()
      .from(invitaciones)
      .where(eq(invitaciones.barberiaId, result.barberiaId));
    expect(invitacion.barberoId).toBe(barbero.id);
    expect(invitacion.rol).toBe("dueno");
    expect(invitacion.tokenHash).toBe(hashToken(result.token));
    expect(invitacion.tokenHash).not.toBe(result.token);

    const movimientos = await db
      .select()
      .from(auditoria)
      .where(eq(auditoria.accion, "barberia.crear"));
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0].barberiaId).toBe(result.barberiaId);
    expect(movimientos[0].adminId).toBe(USUARIO_ADMIN);
  });

  it("permite crear sin teléfono", async () => {
    const result = await crearBarberiaAdmin(
      {
        adminUsuarioId: USUARIO_ADMIN,
        nombre: "Sin Teléfono",
        slug: "sin-telefono",
      },
      db
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const [barberia] = await db
      .select()
      .from(barberias)
      .where(eq(barberias.id, result.barberiaId));
    expect(barberia.telefonoWhatsapp).toBeNull();
  });

  it("rechaza a un usuario que no es admin", async () => {
    const result = await crearBarberiaAdmin(
      {
        adminUsuarioId: USUARIO_NO_ADMIN,
        nombre: "Intruso",
        slug: "intruso",
      },
      db
    );

    expect(result).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("valida el uuid del administrador y el teléfono", async () => {
    expect(
      await crearBarberiaAdmin(
        { adminUsuarioId: "no-uuid", nombre: "X", slug: "uuid-invalido" },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await crearBarberiaAdmin(
        {
          adminUsuarioId: USUARIO_ADMIN,
          nombre: "Teléfono malo",
          slug: "telefono-malo",
          telefono: "abc",
        },
        db
      )
    ).toEqual({ ok: false, code: "TELEFONO_INVALIDO" });
  });

  it("rechaza slugs reservados o ya usados", async () => {
    expect(
      await crearBarberiaAdmin(
        { adminUsuarioId: USUARIO_ADMIN, nombre: "Reservado", slug: "admin" },
        db
      )
    ).toEqual({ ok: false, code: "SLUG_RESERVADO" });

    expect(
      await crearBarberiaAdmin(
        {
          adminUsuarioId: USUARIO_ADMIN,
          nombre: "Repetido",
          slug: "barberia-a",
        },
        db
      )
    ).toEqual({ ok: false, code: "SLUG_EN_USO" });
  });
});

describe("invitaciones del dueño", () => {
  async function invitacionDuenoExitoso(
    barberiaId = BARBERIA_A
  ): Promise<{ token: string; expiraAt: string }> {
    const result = await generarInvitacionDueno(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId },
      db
    );
    if (!result.ok) {
      throw new Error(`Se esperaba éxito, se recibió ${result.code}`);
    }
    return { token: result.token, expiraAt: result.expiraAt };
  }

  it("genera una invitación de dueño con hash y sin token en claro", async () => {
    const { token } = await invitacionDuenoExitoso();

    const pendientes = await db
      .select()
      .from(invitaciones)
      .where(
        and(
          eq(invitaciones.barberiaId, BARBERIA_A),
          eq(invitaciones.rol, "dueno")
        )
      );

    expect(pendientes).toHaveLength(1);
    expect(pendientes[0].tokenHash).toBe(hashToken(token));
    expect(pendientes[0].tokenHash).not.toBe(token);
    expect(pendientes[0].usadaAt).toBeNull();
    expect(pendientes[0].revocadaAt).toBeNull();
  });

  it("al regenerar revoca la invitación anterior", async () => {
    const first = await invitacionDuenoExitoso();
    const second = await invitacionDuenoExitoso();

    const filas = await db
      .select()
      .from(invitaciones)
      .where(
        and(
          eq(invitaciones.barberiaId, BARBERIA_A),
          eq(invitaciones.rol, "dueno")
        )
      );

    expect(filas).toHaveLength(2);
    const porHash = new Map(filas.map((fila) => [fila.tokenHash, fila]));

    const primera = porHash.get(hashToken(first.token));
    const segunda = porHash.get(hashToken(second.token));
    expect(primera?.revocadaAt).not.toBeNull();
    expect(segunda?.revocadaAt).toBeNull();
  });

  it("revoca las invitaciones pendientes del dueño", async () => {
    await invitacionDuenoExitoso();

    const result = await revocarInvitacionDueno(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A },
      db
    );

    expect(result).toEqual({ ok: true, revocadas: 1 });

    const pendientes = await db
      .select()
      .from(invitaciones)
      .where(
        and(
          eq(invitaciones.barberiaId, BARBERIA_A),
          eq(invitaciones.rol, "dueno")
        )
      );
    expect(pendientes.every((fila) => fila.revocadaAt !== null)).toBe(true);
  });

  it("rechaza usuarios que no son admin y barberías inexistentes", async () => {
    expect(
      await generarInvitacionDueno(
        { adminUsuarioId: USUARIO_NO_ADMIN, barberiaId: BARBERIA_A },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await generarInvitacionDueno(
        {
          adminUsuarioId: USUARIO_ADMIN,
          barberiaId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });

  it("rechaza la generación cuando el barbero inicial ya tiene usuario", async () => {
    await db
      .update(barberos)
      .set({ usuarioId: USUARIO_ADMIN })
      .where(eq(barberos.id, BARBERO_A1));

    const result = await generarInvitacionDueno(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A },
      db
    );
    expect(result).toEqual({ ok: false, code: "BARBERO_YA_LIGADO" });
  });
});

describe("estado de la barbería", () => {
  it("suspende y reactiva", async () => {
    const suspendida = await cambiarEstadoBarberia(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A, activa: false },
      db
    );
    expect(suspendida).toEqual({ ok: true, activa: false });

    const reactivada = await cambiarEstadoBarberia(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A, activa: true },
      db
    );
    expect(reactivada).toEqual({ ok: true, activa: true });

    const movimientos = await db
      .select()
      .from(auditoria)
      .where(eq(auditoria.barberiaId, BARBERIA_A));
    expect(movimientos.map((fila) => fila.accion).sort()).toEqual([
      "barberia.reactivar",
      "barberia.suspender",
    ]);
  });

  it("rechaza a quien no es admin y barberías inexistentes", async () => {
    expect(
      await cambiarEstadoBarberia(
        { adminUsuarioId: USUARIO_NO_ADMIN, barberiaId: BARBERIA_A, activa: false },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await cambiarEstadoBarberia(
        {
          adminUsuarioId: USUARIO_ADMIN,
          barberiaId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9",
          activa: false,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });
});

describe("listado de barberías para administración", () => {
  it("calcula estado, conteos e invitación pendiente", async () => {
    const { listBarberiasAdmin } = await import("../src/server/queries/admin");

    await cambiarEstadoBarberia(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A, activa: false },
      db
    );

    await db.insert(membresias).values({
      barberiaId: BARBERIA_B,
      usuarioId: USUARIO_NO_ADMIN,
      rol: 0,
    });

    await db.insert(citas).values([
      {
        barberiaId: BARBERIA_B,
        inicio: "2026-01-15T15:00:00.000Z",
        fin: "2026-01-15T15:30:00.000Z",
        estado: "confirmada",
      },
      {
        barberiaId: BARBERIA_B,
        inicio: "2025-10-01T15:00:00.000Z",
        fin: "2025-10-01T15:30:00.000Z",
        estado: "confirmada",
      },
    ]);

    const now = new Date("2026-01-20T12:00:00.000Z");
    const lista = await listBarberiasAdmin(USUARIO_ADMIN, db, now);

    expect(lista).not.toBeNull();
    const porId = new Map((lista ?? []).map((fila) => [fila.id, fila]));

    const a = porId.get(BARBERIA_A);
    const b = porId.get(BARBERIA_B);

    expect(a?.estado).toBe("suspendida");
    expect(a?.cantidadBarberos).toBe(2);
    expect(a?.invitacionPendiente).toBe(false);

    expect(b?.estado).toBe("activa");
    expect(b?.cantidadBarberos).toBe(1);
    expect(b?.citasUltimoMes).toBe(1);
  });

  it("marca la invitación pendiente del dueño", async () => {
    const { listBarberiasAdmin } = await import("../src/server/queries/admin");

    await generarInvitacionDueno(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A },
      db
    );

    const lista = await listBarberiasAdmin(USUARIO_ADMIN, db);
    const a = (lista ?? []).find((fila) => fila.id === BARBERIA_A);
    expect(a?.estado).toBe("pendiente");
    expect(a?.invitacionPendiente).toBe(true);
  });
});

describe("aceptar invitación de dueño", () => {
  it("crea una membresía de dueño y liga el barbero inicial", async () => {
    const { aceptarInvitacion } = await import(
      "../src/server/actions/invitaciones"
    );

    const generated = await generarInvitacionDueno(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A },
      db
    );
    if (!generated.ok) {
      throw new Error("Se esperaba generar la invitación");
    }

    const result = await aceptarInvitacion(
      { usuarioId: USUARIO_INVITADO, token: generated.token },
      db
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    const [membresia] = await db
      .select()
      .from(membresias)
      .where(
        and(
          eq(membresias.barberiaId, BARBERIA_A),
          eq(membresias.usuarioId, USUARIO_INVITADO)
        )
      );
    expect(membresia.rol).toBe(0);

    const [barbero] = await db
      .select()
      .from(barberos)
      .where(eq(barberos.id, result.barberoId));
    expect(barbero.usuarioId).toBe(USUARIO_INVITADO);

    const { listBarberiasAdmin } = await import("../src/server/queries/admin");
    const lista = await listBarberiasAdmin(USUARIO_ADMIN, db);
    const a = (lista ?? []).find((fila) => fila.id === BARBERIA_A);
    expect(a?.estado).toBe("activa");
  });

  it("acepta una sola vez el token de dueño con aceptaciones simultáneas", async () => {
    const { aceptarInvitacion } = await import(
      "../src/server/actions/invitaciones"
    );
    const otroUsuario = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
    await insertarUsuario(otroUsuario, "otro@example.com", "Otro");

    const generated = await generarInvitacionDueno(
      { adminUsuarioId: USUARIO_ADMIN, barberiaId: BARBERIA_A },
      db
    );
    if (!generated.ok) {
      throw new Error("Se esperaba generar la invitación");
    }

    const results = await Promise.all([
      aceptarInvitacion(
        { usuarioId: USUARIO_INVITADO, token: generated.token },
        db
      ),
      aceptarInvitacion({ usuarioId: otroUsuario, token: generated.token }, db),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toHaveLength(1);
  });
});


describe("resumen agregado de administración", () => {
  const CLIENTE_SECRETO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const BARBERIA_C = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc";

  it("devuelve solo conteos agregados y ningún dato de clientes", async () => {
    const { getAdminResumen } = await import("../src/server/queries/admin");

    await db
      .update(barberias)
      .set({ activa: false })
      .where(eq(barberias.id, BARBERIA_A));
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
    });

    await db.insert(clientes).values({
      id: CLIENTE_SECRETO,
      barberiaId: BARBERIA_B,
      nombre: "Cliente Secreto",
      telefonoE164: "+525500000001",
    });

    const crearCita = (inicio: string) => ({
      barberiaId: BARBERIA_B,
      clienteId: CLIENTE_SECRETO,
      inicio,
      fin: new Date(new Date(inicio).getTime() + 30 * 60 * 1000).toISOString(),
      estado: "confirmada",
    });

    await db.insert(citas).values([
      crearCita("2026-01-19T15:00:00.000Z"),
      crearCita("2026-01-07T15:00:00.000Z"),
      crearCita("2026-01-02T15:00:00.000Z"),
      crearCita("2025-12-24T15:00:00.000Z"),
      crearCita("2025-11-01T15:00:00.000Z"),
    ]);

    const now = new Date("2026-01-20T12:00:00.000Z");
    const resumen = await getAdminResumen(USUARIO_ADMIN, db, now);

    expect(resumen).not.toBeNull();
    if (!resumen) {
      return;
    }

    expect(resumen.totalBarberias).toBe(3);
    expect(resumen.activas).toBe(1);
    expect(resumen.pendientes).toBe(1);
    expect(resumen.suspendidas).toBe(1);
    expect(resumen.citasUltimoMes).toBe(4);
    expect(resumen.citasPorSemana.map((semana) => semana.total)).toEqual([
      1, 1, 1, 1,
    ]);

    expect(Object.keys(resumen).sort()).toEqual([
      "activas",
      "citasPorSemana",
      "citasUltimoMes",
      "pendientes",
      "suspendidas",
      "totalBarberias",
    ]);

    const serializado = JSON.stringify(resumen);
    expect(serializado).not.toContain("Cliente Secreto");
    expect(serializado).not.toContain("+525500000001");
  });

  it("no revela el resumen a quien no es admin", async () => {
    const { getAdminResumen } = await import("../src/server/queries/admin");
    expect(await getAdminResumen(USUARIO_NO_ADMIN, db)).toBeNull();
  });
});
