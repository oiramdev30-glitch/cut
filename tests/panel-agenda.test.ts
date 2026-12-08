import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { bloqueos, citas, clientes } from "../src/db/schema";
import {
  cancelarCitaPanel,
  crearBloqueo,
  crearCitaManual,
  editarNotasCita,
  eliminarBloqueo,
  marcarEstadoCita,
  reprogramarCita,
} from "../src/server/actions";
import { createBooking } from "../src/server/actions/booking";
import {
  getAgendaDia,
  getAgendaSemana,
  listBloqueosProximos,
} from "../src/server/queries/agenda";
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
  START_1000,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_BARBERO_A,
} from "./helpers/panel-context";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

async function insertarCita(
  overrides: Partial<typeof citas.$inferInsert> = {}
) {
  const [row] = await db
    .insert(citas)
    .values({
      barberiaId: BARBERIA_A,
      barberoId: BARBERO_A1,
      inicio: START_0900,
      fin: "2026-01-15T15:30:00.000Z",
      estado: "confirmada",
      origen: "web",
      totalCentavos: 15000,
      ...overrides,
    })
    .returning();
  return row;
}

async function citaReservada(
  start = START_0900,
  barberoId = BARBERO_A1
) {
  const result = await createBooking(
    {
      slug: "barberia-a",
      servicioId: SERVICIO_CORTE_A,
      barberoId,
      start,
      nombre: "Ana",
      telefono: "3312345678",
      origen: "web",
      now: NOW,
    },
    db
  );

  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error("No se pudo crear la cita de prueba");
  }

  return result;
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

describe("consultas de agenda", () => {
  it("lista solo citas y bloqueos del tenant y del barbero", async () => {
    await insertarCita({ inicio: START_0900 });
    await insertarCita({
      barberoId: BARBERO_A2,
      inicio: START_1000,
      fin: "2026-01-15T16:30:00.000Z",
    });
    await insertarCita({
      barberiaId: BARBERIA_B,
      barberoId: BARBERO_B1,
      inicio: START_0900,
    });

    await db.insert(bloqueos).values([
      {
        barberiaId: BARBERIA_A,
        barberoId: null,
        inicio: "2026-01-15T18:00:00.000Z",
        fin: "2026-01-15T19:00:00.000Z",
        motivo: "Comida",
      },
      {
        barberiaId: BARBERIA_A,
        barberoId: BARBERO_A1,
        inicio: "2026-01-15T20:00:00.000Z",
        fin: "2026-01-15T21:00:00.000Z",
      },
    ]);

    const todos = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: DATE },
      db
    );
    expect(todos?.citas).toHaveLength(2);
    expect(todos?.bloqueos).toHaveLength(2);

    const soloA1 = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: DATE, barberoId: BARBERO_A1 },
      db
    );
    expect(soloA1?.citas).toHaveLength(1);
    expect(soloA1?.bloqueos).toHaveLength(2);

    const soloA2 = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: DATE, barberoId: BARBERO_A2 },
      db
    );
    expect(soloA2?.citas).toHaveLength(1);
    expect(soloA2?.bloqueos).toHaveLength(1);
  });

  it("devuelve null si el barbero es de otra barbería", async () => {
    const result = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: DATE, barberoId: BARBERO_B1 },
      db
    );

    expect(result).toBeNull();
  });

  it("normaliza la semana al lunes", async () => {
    const semana = await getAgendaSemana(
      { barberiaId: BARBERIA_A, fechaInicio: DATE },
      db
    );

    expect(semana?.fechaInicio).toBe("2026-01-12");
    expect(semana?.dias).toHaveLength(7);
    expect(semana?.dias[3].date).toBe(DATE);
  });

  it("lista los bloqueos próximos solo del tenant", async () => {
    await db.insert(bloqueos).values([
      {
        barberiaId: BARBERIA_A,
        inicio: "2026-01-15T18:00:00.000Z",
        fin: "2026-01-15T19:00:00.000Z",
      },
      {
        barberiaId: BARBERIA_B,
        inicio: "2026-01-15T18:00:00.000Z",
        fin: "2026-01-15T19:00:00.000Z",
      },
    ]);

    const result = await listBloqueosProximos(BARBERIA_A, NOW, db);
    expect(result).toHaveLength(1);
  });

  it("ubica una cita de 23:30 locales en el día local correcto", async () => {
    const cita = await insertarCita({
      inicio: "2026-01-16T05:30:00.000Z",
      fin: "2026-01-16T06:00:00.000Z",
    });

    const diaLocal = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: DATE },
      db
    );
    expect(diaLocal?.citas.map((row) => row.id)).toContain(cita.id);

    const diaSiguiente = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: "2026-01-16" },
      db
    );
    expect(diaSiguiente?.citas.map((row) => row.id)).not.toContain(cita.id);
  });

  it("incluye una cita que cruza la medianoche local en ambos días", async () => {
    const cita = await insertarCita({
      inicio: "2026-01-16T05:30:00.000Z",
      fin: "2026-01-16T06:30:00.000Z",
    });

    const diaAnterior = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: DATE },
      db
    );
    const diaSiguiente = await getAgendaDia(
      { barberiaId: BARBERIA_A, date: "2026-01-16" },
      db
    );

    expect(diaAnterior?.citas.map((row) => row.id)).toContain(cita.id);
    expect(diaSiguiente?.citas.map((row) => row.id)).toContain(cita.id);
  });
});

describe("crear cita manual", () => {
  it("crea la cita, el cliente y marca el origen manual", async () => {
    const result = await crearCitaManual(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "09:00",
        nombre: "Juan Pérez",
        telefono: "3312345678",
        now: NOW,
      },
      db
    );

    expect(result).toMatchObject({
      ok: true,
      inicio: "2026-01-15T15:00:00.000Z",
      fin: "2026-01-15T15:30:00.000Z",
      totalCentavos: 15000,
      fueraDeHorario: false,
    });

    if (!result.ok) {
      return;
    }

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, result.citaId));
    expect(cita).toMatchObject({
      origen: "manual",
      estado: "confirmada",
      barberiaId: BARBERIA_A,
    });

    const [cliente] = await db
      .select()
      .from(clientes)
      .where(eq(clientes.telefonoE164, "+523312345678"));
    expect(cliente?.nombre).toBe("Juan Pérez");
  });

  it("rechaza citas manuales de una barbería suspendida y las acepta al reactivar", async () => {
    const base = {
      context: CONTEXTO_A,
      barberoId: BARBERO_A1,
      servicioId: SERVICIO_CORTE_A,
      fecha: DATE,
      nombre: "Juan Pérez",
      telefono: "3312345678",
      now: NOW,
    };

    await db.execute(
      sql`UPDATE barberias SET activa = false WHERE id = ${BARBERIA_A}`
    );

    expect(await crearCitaManual({ ...base, hora: "09:00" }, db)).toMatchObject(
      { ok: false, code: "NO_ENCONTRADO" }
    );

    await db.execute(
      sql`UPDATE barberias SET activa = true WHERE id = ${BARBERIA_A}`
    );

    expect((await crearCitaManual({ ...base, hora: "10:00" }, db)).ok).toBe(
      true
    );
  });

  it("permite varias citas del mismo cliente", async () => {
    const base = {
      context: CONTEXTO_A,
      barberoId: BARBERO_A1,
      servicioId: SERVICIO_CORTE_A,
      fecha: DATE,
      nombre: "Juan Pérez",
      telefono: "3312345678",
      now: NOW,
    };

    expect((await crearCitaManual({ ...base, hora: "09:00" }, db)).ok).toBe(
      true
    );
    expect((await crearCitaManual({ ...base, hora: "10:00" }, db)).ok).toBe(
      true
    );
  });

  it("marca fuera de horario pero crea la cita", async () => {
    const result = await crearCitaManual(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "08:00",
        nombre: "Juan Pérez",
        telefono: "3312345678",
        now: NOW,
      },
      db
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.fueraDeHorario).toBe(true);
    }
  });

  it("rechaza traslapes y barberos ajenos", async () => {
    await citaReservada(START_0900);

    const traslape = await crearCitaManual(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "09:15",
        nombre: "Juan Pérez",
        telefono: "3312345678",
        now: NOW,
      },
      db
    );
    expect(traslape).toEqual({ ok: false, code: "SLOT_TOMADO" });

    const ajeno = await crearCitaManual(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_B1,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "11:00",
        nombre: "Juan Pérez",
        telefono: "3312345678",
        now: NOW,
      },
      db
    );
    expect(ajeno).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });

  it("permite al barbero agendar para sí mismo y valida el teléfono", async () => {
    const propia = await crearCitaManual(
      {
        context: CONTEXTO_BARBERO_A,
        barberoId: BARBERO_A1,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "09:00",
        nombre: "Juan Pérez",
        telefono: "3312345678",
        now: NOW,
      },
      db
    );
    expect(propia.ok).toBe(true);

    const ajena = await crearCitaManual(
      {
        context: CONTEXTO_BARBERO_A,
        barberoId: BARBERO_A2,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "10:00",
        nombre: "Juan Pérez",
        telefono: "3312345678",
        now: NOW,
      },
      db
    );
    expect(ajena).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const telefonoMalo = await crearCitaManual(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "09:00",
        nombre: "Juan Pérez",
        telefono: "123",
        now: NOW,
      },
      db
    );
    expect(telefonoMalo).toEqual({ ok: false, code: "TELEFONO_INVALIDO" });
  });

  it("resuelve tres citas simultáneas con un solo ganador", async () => {
    const base = {
      context: CONTEXTO_A,
      barberoId: BARBERO_A1,
      servicioId: SERVICIO_CORTE_A,
      fecha: DATE,
      hora: "09:00",
      now: NOW,
    };

    const resultados = await Promise.all(
      ["3312345601", "3312345602", "3312345603"].map((telefono, index) =>
        crearCitaManual(
          { ...base, nombre: `Cliente ${index}`, telefono },
          db
        )
      )
    );

    expect(resultados.filter((resultado) => resultado.ok)).toHaveLength(1);
    expect(
      resultados.filter(
        (resultado) => !resultado.ok && resultado.code === "SLOT_TOMADO"
      )
    ).toHaveLength(2);
  });

  it("produce el mismo fin que una reserva web del mismo servicio y barbero", async () => {
    const web = await createBooking(
      {
        slug: "barberia-a",
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        start: START_0900,
        nombre: "Ana Web",
        telefono: "3312345678",
        origen: "web",
        now: NOW,
      },
      db
    );
    expect(web.ok).toBe(true);

    if (!web.ok) {
      return;
    }

    await db
      .update(citas)
      .set({ estado: "cancelada_negocio" })
      .where(eq(citas.id, web.citaId));

    const manual = await crearCitaManual(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        servicioId: SERVICIO_CORTE_A,
        fecha: DATE,
        hora: "09:00",
        nombre: "Ana Manual",
        telefono: "3312345679",
        now: NOW,
      },
      db
    );

    expect(manual.ok).toBe(true);
    if (!manual.ok) {
      return;
    }

    expect(manual.inicio).toBe(web.inicio);
    expect(manual.fin).toBe(web.fin);
  });
});

describe("estado y notas de la cita", () => {
  it("solo permite completar citas que ya iniciaron", async () => {
    const futura = await insertarCita({ inicio: START_0900 });

    expect(
      await marcarEstadoCita(
        { context: CONTEXTO_A, citaId: futura.id, estado: "completada", now: NOW },
        db
      )
    ).toEqual({ ok: false, code: "TRANSICION_INVALIDA" });

    const pasada = await insertarCita({
      inicio: "2026-01-15T11:00:00.000Z",
      fin: "2026-01-15T11:30:00.000Z",
    });

    expect(
      await marcarEstadoCita(
        { context: CONTEXTO_A, citaId: pasada.id, estado: "completada", now: NOW },
        db
      )
    ).toEqual({ ok: true, citaId: pasada.id });
  });

  it("permite deshacer completada o no asistió", async () => {
    const cita = await insertarCita({
      inicio: "2026-01-15T11:00:00.000Z",
      fin: "2026-01-15T11:30:00.000Z",
      estado: "completada",
    });

    expect(
      await marcarEstadoCita(
        { context: CONTEXTO_A, citaId: cita.id, estado: "confirmada", now: NOW },
        db
      )
    ).toEqual({ ok: true, citaId: cita.id });
  });

  it("no toca citas de otro tenant y exige dueño", async () => {
    const [ajena] = await db
      .insert(citas)
      .values({
        barberiaId: BARBERIA_B,
        barberoId: BARBERO_B1,
        inicio: START_0900,
        fin: "2026-01-15T15:30:00.000Z",
        estado: "confirmada",
      })
      .returning();

    expect(
      await editarNotasCita(
        { context: CONTEXTO_A, citaId: ajena.id, notas: "hola" },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await editarNotasCita(
        { context: CONTEXTO_BARBERO_A, citaId: ajena.id, notas: "hola" },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });

  it("edita las notas", async () => {
    const cita = await insertarCita();

    expect(
      await editarNotasCita(
        { context: CONTEXTO_A, citaId: cita.id, notas: "  Llegó temprano  " },
        db
      )
    ).toEqual({ ok: true, citaId: cita.id });

    const [after] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, cita.id));
    expect(after.notas).toBe("Llegó temprano");
  });
});

describe("reprogramar cita", () => {
  it("conserva la duración y puede cambiar de barbero", async () => {
    const created = await citaReservada(START_0900);

    const result = await reprogramarCita(
      {
        context: CONTEXTO_A,
        citaId: created.citaId,
        barberoId: BARBERO_A2,
        fecha: DATE,
        hora: "10:00",
      },
      db
    );

    expect(result).toEqual({ ok: true, citaId: created.citaId });

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, created.citaId));
    expect(cita.barberoId).toBe(BARBERO_A2);
    expect(new Date(cita.inicio).toISOString()).toBe(
      "2026-01-15T16:00:00.000Z"
    );
    expect(new Date(cita.fin).toISOString()).toBe(
      "2026-01-15T16:30:00.000Z"
    );
  });

  it("rechaza barberos ajenos, citas no confirmadas y traslapes", async () => {
    const created = await citaReservada(START_0900);

    expect(
      await reprogramarCita(
        {
          context: CONTEXTO_A,
          citaId: created.citaId,
          barberoId: BARBERO_B1,
          fecha: DATE,
          hora: "10:00",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    await db
      .update(citas)
      .set({ estado: "completada" })
      .where(eq(citas.id, created.citaId));

    expect(
      await reprogramarCita(
        {
          context: CONTEXTO_A,
          citaId: created.citaId,
          barberoId: BARBERO_A1,
          fecha: DATE,
          hora: "10:00",
        },
        db
      )
    ).toEqual({ ok: false, code: "TRANSICION_INVALIDA" });
  });

  it("detecta el traslape al mover la cita", async () => {
    const primera = await citaReservada(START_0900);
    const segunda = await citaReservada(START_1000);

    expect(
      await reprogramarCita(
        {
          context: CONTEXTO_A,
          citaId: segunda.citaId,
          barberoId: BARBERO_A1,
          fecha: DATE,
          hora: "09:00",
        },
        db
      )
    ).toEqual({ ok: false, code: "SLOT_TOMADO" });

    expect(primera.citaId).not.toBe(segunda.citaId);
  });
});

describe("bloqueos", () => {
  it("crea un bloqueo de día completo y lista las citas afectadas", async () => {
    const confirmada = await insertarCita({ inicio: START_0900 });
    await insertarCita({
      inicio: "2026-01-15T16:00:00.000Z",
      fin: "2026-01-15T16:30:00.000Z",
      estado: "completada",
    });

    const result = await crearBloqueo(
      {
        context: CONTEXTO_A,
        barberoId: BARBERO_A1,
        fechaInicio: DATE,
        diaCompleto: true,
        motivo: "Vacaciones",
      },
      db
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(result.citasAfectadas.map((cita) => cita.id)).toEqual([
      confirmada.id,
    ]);

    const [bloqueo] = await db
      .select()
      .from(bloqueos)
      .where(eq(bloqueos.id, result.bloqueoId));
    expect(bloqueo.motivo).toBe("Vacaciones");
    expect(new Date(bloqueo.inicio).toISOString()).toBe(
      "2026-01-15T06:00:00.000Z"
    );
    expect(new Date(bloqueo.fin).toISOString()).toBe(
      "2026-01-16T06:00:00.000Z"
    );
  });

  it("crea un bloqueo por horas y valida el rango", async () => {
    const ok = await crearBloqueo(
      {
        context: CONTEXTO_A,
        fechaInicio: DATE,
        horaInicio: "12:00",
        horaFin: "13:00",
        diaCompleto: false,
      },
      db
    );
    expect(ok.ok).toBe(true);

    if (ok.ok) {
      const [bloqueo] = await db
        .select()
        .from(bloqueos)
        .where(eq(bloqueos.id, ok.bloqueoId));
      expect(new Date(bloqueo.inicio).toISOString()).toBe(
        "2026-01-15T18:00:00.000Z"
      );
      expect(new Date(bloqueo.fin).toISOString()).toBe(
        "2026-01-15T19:00:00.000Z"
      );
    }

    expect(
      await crearBloqueo(
        {
          context: CONTEXTO_A,
          fechaInicio: DATE,
          horaInicio: "13:00",
          horaFin: "12:00",
          diaCompleto: false,
        },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });
  });

  it("rechaza barberos ajenos y exige dueño", async () => {
    expect(
      await crearBloqueo(
        {
          context: CONTEXTO_A,
          barberoId: BARBERO_B1,
          fechaInicio: DATE,
          diaCompleto: true,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await crearBloqueo(
        {
          context: CONTEXTO_BARBERO_A,
          fechaInicio: DATE,
          diaCompleto: true,
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("elimina el bloqueo solo dentro del tenant", async () => {
    const result = await crearBloqueo(
      {
        context: CONTEXTO_A,
        fechaInicio: DATE,
        diaCompleto: true,
      },
      db
    );

    if (!result.ok) {
      throw new Error("No se pudo crear el bloqueo");
    }

    expect(
      await eliminarBloqueo(
        { context: CONTEXTO_A, bloqueoId: result.bloqueoId },
        db
      )
    ).toEqual({ ok: true, bloqueoId: result.bloqueoId });

    expect(
      await eliminarBloqueo(
        { context: CONTEXTO_A, bloqueoId: result.bloqueoId },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });
});

describe("cancelar cita desde el panel", () => {
  it("cancela una cita confirmada como negocio", async () => {
    const created = await citaReservada(START_0900);

    expect(
      await cancelarCitaPanel(
        { context: CONTEXTO_A, citaId: created.citaId, now: NOW },
        db
      )
    ).toEqual({ ok: true, citaId: created.citaId });

    const [cita] = await db
      .select()
      .from(citas)
      .where(eq(citas.id, created.citaId));
    expect(cita.estado).toBe("cancelada_negocio");
  });

  it("permite al barbero cancelar su cita y no cancelar dos veces", async () => {
    const created = await citaReservada(START_0900);

    expect(
      await cancelarCitaPanel(
        { context: CONTEXTO_BARBERO_A, citaId: created.citaId, now: NOW },
        db
      )
    ).toEqual({ ok: true, citaId: created.citaId });

    await cancelarCitaPanel(
      { context: CONTEXTO_A, citaId: created.citaId, now: NOW },
      db
    );

    expect(
      await cancelarCitaPanel(
        { context: CONTEXTO_A, citaId: created.citaId, now: NOW },
        db
      )
    ).toEqual({ ok: false, code: "TRANSICION_INVALIDA" });
  });
});
