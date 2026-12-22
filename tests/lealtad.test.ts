import { and, count, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  adminsPlataforma,
  barberiaModulos as barberia_modulos,
  cita_servicios,
  citas,
  clientes,
  lealtad_canjes,
  lealtad_config,
  lealtad_sellos,
  lealtad_tarjetas_acceso,
  usuarios,
} from "../src/db/schema";
import { marcarEstadoCita } from "../src/server/actions/agenda";
import { createBooking } from "../src/server/actions/booking";
import {
  activarLealtadConfig,
  canjearPremioLealtad,
  guardarLealtadConfig,
  sellarCitaSiAplica,
  type GuardarLealtadConfigInput,
} from "../src/server/actions/lealtad";
import {
  getAdminBarberiaDetalle,
  getAdminResumen,
} from "../src/server/queries/admin";
import {
  getLealtadConfigActiva,
  getProgresoLealtad,
  getTarjetaPorTokenHash,
  tarjetaAccesoCoincide,
} from "../src/server/queries/lealtad";
import { hashToken } from "../src/server/tokens";
import {
  BARBERIA_A,
  BARBERIA_B,
  BARBERO_A1,
  BARBERO_A2,
  NOW,
  SERVICIO_BARBA_A,
  SERVICIO_CORTE_A,
  START_0900,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_BARBERO_A,
  USUARIO_BARBERO_A,
  USUARIO_DUENO_A,
  contextoDueno as duenoDe,
} from "./helpers/panel-context";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const USUARIO_ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const CLIENTE_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CLIENTE_B_ID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
const FIN_DEL_DIA = new Date("2026-01-15T23:59:00.000Z");

let horaSeq = 0;

function siguienteInicio(): string {
  horaSeq += 1;
  const hora = 14 + horaSeq;
  return `2026-01-15T${String(hora).padStart(2, "0")}:00:00.000Z`;
}

async function insertarCliente(
  barberiaId: string,
  id: string,
  nombre = "Ana María",
  telefono = "+523312345678",
) {
  const [cliente] = await db
    .insert(clientes)
    .values({ id, barberiaId, nombre, telefonoE164: telefono })
    .returning();
  return cliente;
}

async function insertarCita(opts: {
  barberiaId?: string;
  barberoId?: string;
  clienteId: string;
  servicioId?: string;
  totalCentavos?: number;
  estado?: string;
}) {
  const inicio = siguienteInicio();
  const hora = Number(inicio.slice(11, 13));
  const fin = `2026-01-15T${String(hora).padStart(2, "0")}:30:00.000Z`;
  const barberiaId = opts.barberiaId ?? BARBERIA_A;
  const servicioId = opts.servicioId ?? SERVICIO_CORTE_A;

  const [cita] = await db
    .insert(citas)
    .values({
      barberiaId,
      barberoId: opts.barberoId ?? BARBERO_A1,
      clienteId: opts.clienteId,
      inicio,
      fin,
      estado: opts.estado ?? "confirmada",
      origen: "web",
      totalCentavos: opts.totalCentavos ?? 15000,
    })
    .returning();

  await db.insert(cita_servicios).values({
    citaId: cita.id,
    servicioId,
    nombre: servicioId === SERVICIO_BARBA_A ? "Barba" : "Corte",
    duracionMin: 30,
    precioCentavos: opts.totalCentavos ?? 15000,
  });

  return cita;
}

function configBase(
  overrides: Partial<GuardarLealtadConfigInput> = {},
): GuardarLealtadConfigInput {
  return {
    context: CONTEXTO_A,
    activa: true,
    metaCortes: 2,
    premioTipo: "descuento_porcentaje",
    premioServicioId: null,
    premioPorcentaje: 20,
    premioTexto: null,
    serviciosCuentan: "todos",
    serviciosIds: [],
    colorTarjeta: "#2563eb",
    iconoSello: "tijeras",
    ...overrides,
  };
}

async function contarSellos(barberiaId = BARBERIA_A): Promise<number> {
  const [resultado] = await db
    .select({ value: count() })
    .from(lealtad_sellos)
    .where(eq(lealtad_sellos.barberiaId, barberiaId));
  return resultado?.value ?? 0;
}

async function completar(citaId: string) {
  const resultado = await marcarEstadoCita(
    { context: CONTEXTO_A, citaId, estado: "completada", now: FIN_DEL_DIA },
    db,
  );
  expect(resultado.ok).toBe(true);
  return resultado;
}

beforeEach(async () => {
  horaSeq = 0;
  await truncateAll();
  await seedServerFixtures();
  await db.insert(usuarios).values([
    { id: USUARIO_DUENO_A, nombre: "Dueño A", email: "dueno-a@example.com" },
    { id: USUARIO_BARBERO_A, nombre: "Barbero A", email: "barbero-a@example.com" },
    { id: USUARIO_ADMIN, nombre: "Admin", email: "admin@example.com" },
  ]);
  await db.insert(adminsPlataforma).values({ usuarioId: USUARIO_ADMIN });
});

afterAll(async () => {
  await testClient.end();
});

describe("configuración de lealtad", () => {
  it("solo el dueño configura; el barbero no", async () => {
    const denegado = await guardarLealtadConfig(
      configBase({ context: CONTEXTO_BARBERO_A }),
      db,
    );
    expect(denegado.ok).toBe(false);

    const ok = await guardarLealtadConfig(configBase(), db);
    expect(ok).toEqual({ ok: true, activa: true });

    const [modulo] = await db
      .select()
      .from(barberia_modulos)
      .where(
        and(
          eq(barberia_modulos.barberiaId, BARBERIA_A),
          eq(barberia_modulos.modulo, "lealtad"),
        ),
      );
    expect(modulo.activo).toBe(true);
  });

  it("valida meta, premio e icono antes de guardar", async () => {
    expect(
      (await guardarLealtadConfig(configBase({ metaCortes: 1 }), db)).ok,
    ).toBe(false);
    expect(
      (
        await guardarLealtadConfig(
          configBase({
            premioTipo: "servicio_gratis",
            premioServicioId: null,
            premioPorcentaje: null,
          }),
          db,
        )
      ).ok,
    ).toBe(false);
    expect(
      (await guardarLealtadConfig(configBase({ iconoSello: "nope" }), db)).ok,
    ).toBe(false);
    expect(
      (
        await guardarLealtadConfig(
          configBase({ serviciosCuentan: "seleccionados", serviciosIds: [] }),
          db,
        )
      ).ok,
    ).toBe(false);
  });

  it("activar crea la configuración por defecto y el registro del módulo", async () => {
    const resultado = await activarLealtadConfig(
      { context: CONTEXTO_A },
      db,
    );
    expect(resultado).toEqual({ ok: true, activa: true });

    const config = await getLealtadConfigActiva(BARBERIA_A, db);
    expect(config?.metaCortes).toBe(10);
    expect(config?.premioTipo).toBe("descuento_porcentaje");
  });
});

describe("módulo apagado", () => {
  it("sin configuración no sella, no hay progreso y el canje se rechaza", async () => {
    const cliente = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    const cita = await insertarCita({ clienteId: cliente.id });

    const completada = await completar(cita.id);
    expect(completada.ok && completada.selloAgregado).toBeFalsy();
    expect(await contarSellos()).toBe(0);
    expect(await getProgresoLealtad(BARBERIA_A, cliente.id, db)).toBeNull();

    const canje = await canjearPremioLealtad(
      { context: CONTEXTO_A, citaId: cita.id },
      db,
    );
    expect(canje).toEqual({ ok: false, code: "LEALTAD_APAGADA" });
  });

  it("apagar conserva sellos y canjes; reactivar los recupera", async () => {
    await guardarLealtadConfig(configBase({ metaCortes: 2 }), db);
    const cliente = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    const c1 = await insertarCita({ clienteId: cliente.id });
    const c2 = await insertarCita({ clienteId: cliente.id });
    await completar(c1.id);
    await completar(c2.id);
    const c3 = await insertarCita({ clienteId: cliente.id });
    const canje = await canjearPremioLealtad(
      { context: CONTEXTO_A, citaId: c3.id },
      db,
    );
    expect(canje.ok).toBe(true);

    const apagado = await guardarLealtadConfig(
      configBase({ activa: false, metaCortes: 2 }),
      db,
    );
    expect(apagado).toEqual({ ok: true, activa: false });
    expect(await contarSellos()).toBe(2);
    expect(await getProgresoLealtad(BARBERIA_A, cliente.id, db)).toBeNull();

    const [modulo] = await db
      .select()
      .from(barberia_modulos)
      .where(eq(barberia_modulos.barberiaId, BARBERIA_A));
    expect(modulo.activo).toBe(false);

    await activarLealtadConfig({ context: CONTEXTO_A }, db);
    const progreso = await getProgresoLealtad(BARBERIA_A, cliente.id, db);
    expect(progreso?.sellosSinCanjear).toBe(0);
    const [canjes] = await db
      .select({ value: count() })
      .from(lealtad_canjes)
      .where(eq(lealtad_canjes.barberiaId, BARBERIA_A));
    expect(canjes.value).toBe(1);
  });
});

describe("sellado", () => {
  it("sella al completar, es idempotente y al revertir quita el sello", async () => {
    await guardarLealtadConfig(configBase({ metaCortes: 5 }), db);
    const cliente = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    const cita = await insertarCita({ clienteId: cliente.id });

    const primera = await completar(cita.id);
    expect(primera.ok && primera.selloAgregado).toBe(true);
    expect(await contarSellos()).toBe(1);

    // Repetir el sellado directo no duplica (UNIQUE por cita).
    const repetido = await sellarCitaSiAplica(db, {
      barberiaId: BARBERIA_A,
      clienteId: cliente.id,
      citaId: cita.id,
      servicioIds: [SERVICIO_CORTE_A],
    });
    expect(repetido).toBe("ya_existe");
    expect(await contarSellos()).toBe(1);

    const revertida = await marcarEstadoCita(
      { context: CONTEXTO_A, citaId: cita.id, estado: "confirmada", now: FIN_DEL_DIA },
      db,
    );
    expect(revertida.ok).toBe(true);
    expect(await contarSellos()).toBe(0);

    const otraVez = await completar(cita.id);
    expect(otraVez.ok && otraVez.selloAgregado).toBe(true);
    expect(await contarSellos()).toBe(1);
  });

  it("solo cuentan los servicios seleccionados", async () => {
    await guardarLealtadConfig(
      configBase({
        metaCortes: 5,
        serviciosCuentan: "seleccionados",
        serviciosIds: [SERVICIO_CORTE_A],
      }),
      db,
    );
    const cliente = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    const barba = await insertarCita({
      clienteId: cliente.id,
      servicioId: SERVICIO_BARBA_A,
    });
    const corte = await insertarCita({ clienteId: cliente.id });

    await completar(barba.id);
    expect(await contarSellos()).toBe(0);

    await completar(corte.id);
    expect(await contarSellos()).toBe(1);
  });

  it("el barbero sella sus citas pero no las de otro barbero", async () => {
    await guardarLealtadConfig(configBase({ metaCortes: 5 }), db);
    const cliente = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    const propia = await insertarCita({ clienteId: cliente.id });
    const ajena = await insertarCita({
      clienteId: cliente.id,
      barberoId: BARBERO_A2,
    });

    const sellada = await marcarEstadoCita(
      { context: CONTEXTO_BARBERO_A, citaId: propia.id, estado: "completada", now: FIN_DEL_DIA },
      db,
    );
    expect(sellada.ok).toBe(true);

    const denegada = await marcarEstadoCita(
      { context: CONTEXTO_BARBERO_A, citaId: ajena.id, estado: "completada", now: FIN_DEL_DIA },
      db,
    );
    expect(denegada).toEqual({ ok: false, code: "NO_ENCONTRADO" });
    expect(await contarSellos()).toBe(1);
  });
});

describe("canje", () => {
  async function clienteConSellos(cantidad: number, meta = 2) {
    await guardarLealtadConfig(configBase({ metaCortes: meta }), db);
    const cliente = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    for (let i = 0; i < cantidad; i += 1) {
      const cita = await insertarCita({ clienteId: cliente.id });
      await completar(cita.id);
    }
    return cliente;
  }

  it("consume exactamente la meta, deja el total con descuento y conserva extras", async () => {
    const cliente = await clienteConSellos(3, 2);
    const citaPremio = await insertarCita({ clienteId: cliente.id });

    const resultado = await canjearPremioLealtad(
      { context: CONTEXTO_A, citaId: citaPremio.id },
      db,
    );
    expect(resultado).toMatchObject({
      ok: true,
      totalCentavos: 12000,
      totalAntesCentavos: 15000,
    });

    const [canje] = await db
      .select()
      .from(lealtad_canjes)
      .where(eq(lealtad_canjes.citaId, citaPremio.id));
    expect(canje.sellosUsados).toBe(2);
    expect(canje.premioPorcentaje).toBe(20);
    expect(canje.totalDespuesCentavos).toBe(12000);

    const [citaActualizada] = await db
      .select({ total: citas.totalCentavos })
      .from(citas)
      .where(eq(citas.id, citaPremio.id));
    expect(citaActualizada.total).toBe(12000);

    const progreso = await getProgresoLealtad(BARBERIA_A, cliente.id, db);
    expect(progreso?.sellosSinCanjear).toBe(1);
    expect(progreso?.listoParaCanje).toBe(false);
  });

  it("servicio gratis deja la cita en 0", async () => {
    await guardarLealtadConfig(
      configBase({
        metaCortes: 2,
        premioTipo: "servicio_gratis",
        premioServicioId: SERVICIO_CORTE_A,
        premioPorcentaje: null,
      }),
      db,
    );
    const cliente = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    for (let i = 0; i < 2; i += 1) {
      await completar((await insertarCita({ clienteId: cliente.id })).id);
    }
    const citaPremio = await insertarCita({ clienteId: cliente.id });

    const resultado = await canjearPremioLealtad(
      { context: CONTEXTO_A, citaId: citaPremio.id },
      db,
    );
    expect(resultado.ok && resultado.totalCentavos).toBe(0);
  });

  it("sin sellos suficientes responde LEALTAD_SIN_SELLOS", async () => {
    const cliente = await clienteConSellos(1, 2);
    const citaPremio = await insertarCita({ clienteId: cliente.id });

    const resultado = await canjearPremioLealtad(
      { context: CONTEXTO_A, citaId: citaPremio.id },
      db,
    );
    expect(resultado).toEqual({ ok: false, code: "LEALTAD_SIN_SELLOS" });
  });

  it("dos canjes simultáneos con sellos para uno solo: exactamente un ok", async () => {
    const cliente = await clienteConSellos(2, 2);
    const c3 = await insertarCita({ clienteId: cliente.id });
    const c4 = await insertarCita({ clienteId: cliente.id });

    const resultados = await Promise.all([
      canjearPremioLealtad({ context: CONTEXTO_A, citaId: c3.id }, db),
      canjearPremioLealtad({ context: CONTEXTO_A, citaId: c4.id }, db),
    ]);

    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const [canjes] = await db
      .select({ value: count() })
      .from(lealtad_canjes)
      .where(eq(lealtad_canjes.barberiaId, BARBERIA_A));
    expect(canjes.value).toBe(1);

    const [sellosCanjeados] = await db
      .select({ value: count() })
      .from(lealtad_sellos)
      .where(
        and(
          eq(lealtad_sellos.barberiaId, BARBERIA_A),
        ),
      );
    expect(sellosCanjeados.value).toBe(2);
  });

  it("revertir una cita cuyo sello ya se canjeó se rechaza", async () => {
    const cliente = await clienteConSellos(2, 2);
    const [sello] = await db
      .select({ citaId: lealtad_sellos.citaId })
      .from(lealtad_sellos)
      .where(eq(lealtad_sellos.barberiaId, BARBERIA_A))
      .limit(1);
    const citaPremio = await insertarCita({ clienteId: cliente.id });
    const canje = await canjearPremioLealtad(
      { context: CONTEXTO_A, citaId: citaPremio.id },
      db,
    );
    expect(canje.ok).toBe(true);

    const revertida = await marcarEstadoCita(
      { context: CONTEXTO_A, citaId: sello.citaId, estado: "confirmada", now: FIN_DEL_DIA },
      db,
    );
    expect(revertida).toEqual({ ok: false, code: "LEALTAD_YA_CANJEADO" });

    const [cita] = await db
      .select({ estado: citas.estado })
      .from(citas)
      .where(eq(citas.id, sello.citaId));
    expect(cita.estado).toBe("completada");
  });

  it("cambiar la meta después no altera sellos ni canjes históricos", async () => {
    const cliente = await clienteConSellos(3, 5);
    let progreso = await getProgresoLealtad(BARBERIA_A, cliente.id, db);
    expect(progreso?.listoParaCanje).toBe(false);

    await guardarLealtadConfig(configBase({ metaCortes: 2 }), db);
    progreso = await getProgresoLealtad(BARBERIA_A, cliente.id, db);
    expect(progreso).toMatchObject({
      sellosSinCanjear: 3,
      metaCortes: 2,
      listoParaCanje: true,
    });

    const citaPremio = await insertarCita({ clienteId: cliente.id });
    await canjearPremioLealtad(
      { context: CONTEXTO_A, citaId: citaPremio.id },
      db,
    );

    await guardarLealtadConfig(configBase({ metaCortes: 10 }), db);
    const [canjes] = await db
      .select()
      .from(lealtad_canjes)
      .where(eq(lealtad_canjes.barberiaId, BARBERIA_A));
    expect(canjes.sellosUsados).toBe(2);
    expect(await contarSellos()).toBe(3);
  });
});

describe("aislamiento entre barberías", () => {
  it("una cita ajena no se puede canjear y el progreso no se cruza", async () => {
    await guardarLealtadConfig(configBase({ metaCortes: 2 }), db);
    await guardarLealtadConfig(
      configBase({ context: duenoDe(BARBERIA_B), metaCortes: 2 }),
      db,
    );
    const clienteA = await insertarCliente(BARBERIA_A, CLIENTE_ID);
    const clienteB = await insertarCliente(
      BARBERIA_B,
      CLIENTE_B_ID,
      "Cliente B",
      "+523300000001",
    );
    const citaA = await insertarCita({ clienteId: clienteA.id });
    await completar(citaA.id);
    await completar((await insertarCita({ clienteId: clienteA.id })).id);
    const citaPremioA = await insertarCita({ clienteId: clienteA.id });

    const ajeno = await canjearPremioLealtad(
      { context: duenoDe(BARBERIA_B), citaId: citaPremioA.id },
      db,
    );
    expect(ajeno).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const progresoB = await getProgresoLealtad(BARBERIA_B, clienteB.id, db);
    expect(progresoB?.sellosSinCanjear).toBe(0);
    expect(
      await getLealtadConfigActiva(BARBERIA_B, db),
    ).not.toBeNull();
  });
});

describe("token privado de la tarjeta", () => {
  it("al reservar con el módulo activo se crea el acceso y solo viaja el hash", async () => {
    await guardarLealtadConfig(configBase({ metaCortes: 5 }), db);

    const resultado = await createBooking(
      {
        slug: "barberia-a",
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        start: START_0900,
        nombre: "Ana María",
        telefono: "3312345678",
        origen: "web",
        now: NOW,
      },
      db,
    );
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) {
      throw new Error("La reserva de prueba falló");
    }
    expect(resultado.tarjetaToken).not.toBeNull();

    const [acceso] = await db
      .select()
      .from(lealtad_tarjetas_acceso)
      .where(eq(lealtad_tarjetas_acceso.barberiaId, BARBERIA_A));
    expect(acceso.tokenHash).toBe(hashToken(resultado.tarjetaToken ?? ""));
    expect(JSON.stringify(acceso)).not.toContain(resultado.tarjetaToken);

    const tarjeta = await getTarjetaPorTokenHash(
      hashToken(resultado.tarjetaToken ?? ""),
      db,
    );
    expect(tarjeta?.clienteNombre).toBe("Ana María");
    expect(tarjeta?.sellosSinCanjear).toBe(0);

    const ajeno = await getTarjetaPorTokenHash(
      hashToken("token-que-no-existe-en-la-bd-0123456789"),
      db,
    );
    expect(ajeno).toBeNull();
    expect(
      await tarjetaAccesoCoincide(
        BARBERIA_B,
        acceso.clienteId,
        hashToken(resultado.tarjetaToken ?? ""),
        db,
      ),
    ).toBe(false);
  });

  it("sin módulo activo no se crea acceso al reservar", async () => {
    const resultado = await createBooking(
      {
        slug: "barberia-a",
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        start: START_0900,
        nombre: "Ana María",
        telefono: "3312345678",
        origen: "web",
        now: NOW,
      },
      db,
    );
    expect(resultado.ok && resultado.tarjetaToken).toBeNull();

    const [acceso] = await db
      .select()
      .from(lealtad_tarjetas_acceso)
      .where(eq(lealtad_tarjetas_acceso.barberiaId, BARBERIA_A))
      .limit(1);
    expect(acceso).toBeUndefined();
  });

  it("la fila de configuración existe solo tras guardar (sin backfill)", async () => {
    const [config] = await db
      .select()
      .from(lealtad_config)
      .where(eq(lealtad_config.barberiaId, BARBERIA_A))
      .limit(1);
    expect(config).toBeUndefined();
  });
});

describe("plataforma sin datos de clientes", () => {
  it("el resumen y el detalle admin no devuelven tarjetas ni datos de clientes", async () => {
    await guardarLealtadConfig(configBase({ metaCortes: 2 }), db);
    const cliente = await insertarCliente(
      BARBERIA_A,
      CLIENTE_ID,
      "Secreto NombreCliente",
      "+529999999999",
    );
    const cita = await insertarCita({ clienteId: cliente.id });
    await completar(cita.id);

    const resumen = await getAdminResumen(USUARIO_ADMIN, db);
    const detalle = await getAdminBarberiaDetalle(
      USUARIO_ADMIN,
      BARBERIA_A,
      db,
    );

    for (const salida of [resumen, detalle]) {
      const texto = JSON.stringify(salida);
      expect(texto).not.toContain("Secreto NombreCliente");
      expect(texto).not.toContain("+529999999999");
      expect(texto).not.toContain("lealtad");
      expect(texto).not.toContain("sello");
    }
  });
});
