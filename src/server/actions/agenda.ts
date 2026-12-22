import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";

import {
  bloqueos,
  cita_servicios,
  citas,
  horarios_trabajo,
} from "../../db/schema";
import { resolverParametrosBarbero } from "../../lib/availability";
import { normalizeMxPhone } from "../../lib/phone";
import { parseHora } from "../../lib/schedule";
import {
  addDaysToDateString,
  localToUtc,
  now as currentTime,
} from "../../lib/time";
import type { Database } from "../db";
import {
  calcularFin,
  createBookingRecord,
  isSlotTakenError,
} from "../bookings/core";
import { codigoDenegado, esBarbero, puede } from "../permissions";
import { listCitasAfectadas } from "../queries/agenda";
import { getLealtadConfigActiva } from "../queries/lealtad";
import { getBarberiaById } from "../queries/barberias";
import { getBarberoById, getServicioForBarber } from "../queries/catalog";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import { dateSchema, uuidSchema } from "../validation";
import { cancelBookingByBusiness } from "./cancel";
import {
  eliminarSelloSiNoCanjeado,
  sellarCitaSiAplica,
} from "./lealtad";
import type {
  AgendaActionResult,
  CrearBloqueoResult,
  CrearCitaManualResult,
} from "./types";

const horaSchema = z
  .string()
  .refine((value) => parseHora(value) !== null, "Hora inválida");

const crearCitaManualSchema = z.object({
  barberoId: uuidSchema,
  servicioId: uuidSchema,
  fecha: dateSchema,
  hora: horaSchema,
  nombre: z.string().trim().min(1).max(200),
  telefono: z.string().trim().min(1).max(30),
  notas: z.string().max(500).optional(),
});

const estadoSchema = z.enum(["completada", "no_asistio", "confirmada"]);

/** Abortan la transacción del cambio de estado para rechazarlo sin escribir. */
class SelloYaCanjeadoError extends Error {}

const reprogramarSchema = z.object({
  barberoId: uuidSchema,
  fecha: dateSchema,
  hora: horaSchema,
});

const crearBloqueoSchema = z.object({
  barberoId: uuidSchema.nullable().optional(),
  fechaInicio: dateSchema,
  horaInicio: z.string().optional(),
  horaFin: z.string().optional(),
  diaCompleto: z.boolean(),
  motivo: z.string().max(200).optional(),
});

export interface CrearCitaManualInput {
  context: SessionContext | null;
  barberoId: string;
  servicioId: string;
  fecha: string;
  hora: string;
  nombre: string;
  telefono: string;
  notas?: string;
  now?: Date;
}

export interface MarcarEstadoCitaInput {
  context: SessionContext | null;
  citaId: string;
  estado: "completada" | "no_asistio" | "confirmada";
  now?: Date;
}

export interface EditarNotasCitaInput {
  context: SessionContext | null;
  citaId: string;
  notas: string;
}

export interface ReprogramarCitaInput {
  context: SessionContext | null;
  citaId: string;
  barberoId: string;
  fecha: string;
  hora: string;
}

export interface CrearBloqueoInput {
  context: SessionContext | null;
  barberoId?: string | null;
  fechaInicio: string;
  horaInicio?: string;
  horaFin?: string;
  diaCompleto: boolean;
  motivo?: string;
}

export interface EliminarBloqueoInput {
  context: SessionContext | null;
  bloqueoId: string;
}

export interface CancelarCitaPanelInput {
  context: SessionContext | null;
  citaId: string;
  now?: Date;
}

async function estaFueraDeHorario(
  barberiaId: string,
  barberoId: string,
  fecha: string,
  hora: string,
  duracionMin: number,
  database: Database
): Promise<boolean> {
  const dayOfWeek = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  const filtroBarbero = or(
    eq(horarios_trabajo.barberoId, barberoId),
    isNull(horarios_trabajo.barberoId)
  );

  const filas = await database
    .select({
      horaInicio: horarios_trabajo.horaInicio,
      horaFin: horarios_trabajo.horaFin,
    })
    .from(horarios_trabajo)
    .where(
      tenantFilter(
        barberiaId,
        horarios_trabajo.barberiaId,
        and(
          eq(horarios_trabajo.diaSemana, dayOfWeek),
          filtroBarbero
        )
      )
    );

  const inicio = parseHora(hora);
  if (inicio === null) {
    return true;
  }

  const fin = inicio + duracionMin;

  return !filas.some((fila) => {
    const inicioIntervalo = parseHora(fila.horaInicio);
    const finIntervalo = parseHora(fila.horaFin);

    return (
      inicioIntervalo !== null &&
      finIntervalo !== null &&
      inicio >= inicioIntervalo &&
      fin <= finIntervalo
    );
  });
}

export async function crearCitaManual(
  input: CrearCitaManualInput,
  database: Database
): Promise<CrearCitaManualResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "agenda.crear_manual", {
      barberiaId: context.membresia.barberiaId,
      barberoId: input.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  const barberiaId = context.membresia.barberiaId;

  const parsed = crearCitaManualSchema.safeParse({
    barberoId: input.barberoId,
    servicioId: input.servicioId,
    fecha: input.fecha,
    hora: input.hora,
    nombre: input.nombre,
    telefono: input.telefono,
    notas: input.notas,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const telefono = normalizeMxPhone(parsed.data.telefono);
  if (!telefono) {
    return { ok: false, code: "TELEFONO_INVALIDO" };
  }

  const barberia = await getBarberiaById(barberiaId, database);
  if (!barberia || !barberia.activa) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const barbero = await getBarberoById(
    barberiaId,
    parsed.data.barberoId,
    database
  );
  if (!barbero) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const effective = await getServicioForBarber(
    barberiaId,
    barbero.id,
    parsed.data.servicioId,
    database
  );
  if (!effective) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const now = input.now ?? currentTime();
  const inicio = localToUtc(
    parsed.data.fecha,
    parsed.data.hora,
    barberia.timezone
  );
  const parametros = resolverParametrosBarbero(barberia, barbero);

  const fueraDeHorario = await estaFueraDeHorario(
    barberiaId,
    barbero.id,
    parsed.data.fecha,
    parsed.data.hora,
    effective.duracionMin,
    database
  );

  const notas = parsed.data.notas?.trim() ?? "";

  const record = await createBookingRecord(database, {
    barberiaId: barberiaId,
    barberoId: barbero.id,
    clienteNombre: parsed.data.nombre,
    telefonoE164: telefono,
    inicio,
    duracionMin: effective.duracionMin,
    bufferMin: parametros.bufferMin,
    origen: "manual",
    tokenHash: null,
    notas: notas.length > 0 ? notas : null,
    effective,
    now,
  });

  if (!record.ok) {
    if (record.code === "SLOT_TOMADO") {
      return { ok: false, code: "SLOT_TOMADO" };
    }
    return { ok: false, code: "ERROR_INTERNO" };
  }

  return {
    ok: true,
    citaId: record.citaId,
    inicio: record.inicio,
    fin: record.fin,
    totalCentavos: record.totalCentavos,
    barberoId: record.barberoId,
    fueraDeHorario,
  };
}

export async function marcarEstadoCita(
  input: MarcarEstadoCitaInput,
  database: Database
): Promise<AgendaActionResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (
    !uuidSchema.safeParse(input.citaId).success ||
    !estadoSchema.safeParse(input.estado).success
  ) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [cita] = await database
    .select({
      id: citas.id,
      estado: citas.estado,
      inicio: citas.inicio,
      barberoId: citas.barberoId,
      clienteId: citas.clienteId,
    })
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        eq(citas.id, input.citaId)
      )
    )
    .limit(1);

  if (!cita) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (
    !puede(context, "agenda.gestionar", {
      barberiaId,
      barberoId: cita.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  const now = input.now ?? currentTime();

  if (input.estado === "confirmada") {
    if (cita.estado !== "completada" && cita.estado !== "no_asistio") {
      return { ok: false, code: "TRANSICION_INVALIDA" };
    }
  } else {
    if (cita.estado !== "confirmada") {
      return { ok: false, code: "TRANSICION_INVALIDA" };
    }

    if (new Date(cita.inicio).getTime() > now.getTime()) {
      return { ok: false, code: "TRANSICION_INVALIDA" };
    }
  }

  // La puerta de lealtad se lee antes de la transacción: si el módulo no
  // está disponible, el cambio de estado sigue su flujo normal.
  const lealtadActivaPrevia =
    input.estado === "completada" ||
    (input.estado === "confirmada" && cita.estado === "completada")
      ? await getLealtadConfigActiva(barberiaId, database).catch(() => null)
      : null;

  try {
    // El cambio de estado y su efecto en lealtad van en una sola
    // transacción: al completar se sella (si aplica) y al deshacer una
    // (estado previo capturado para el WHERE optimista)
    // cita completada se quita el sello no canjeado; si el sello ya fue
    // canjeado se aborta y se rechaza el cambio.
    const resultado = await database.transaction(async (tx) => {
      const [updated] = await tx
        .update(citas)
        .set({ estado: input.estado })
        .where(
          tenantFilter(
            barberiaId,
            citas.barberiaId,
            and(
              eq(citas.id, input.citaId),
              cita.estado === null
                ? isNull(citas.estado)
                : eq(citas.estado, cita.estado)
            )
          )
        )
        .returning({ id: citas.id });

      if (!updated) {
        return { tipo: "transicion" as const };
      }

      let selloAgregado = false;

      if (
        input.estado === "completada" &&
        lealtadActivaPrevia &&
        cita.clienteId &&
        puede(context, "lealtad.sellar", {
          barberiaId,
          barberoId: cita.barberoId,
        })
      ) {
        const serviciosDeCita = await tx
          .select({ servicioId: cita_servicios.servicioId })
          .from(cita_servicios)
          .where(eq(cita_servicios.citaId, cita.id));

        const resultadoSello = await sellarCitaSiAplica(tx, {
          barberiaId,
          clienteId: cita.clienteId,
          citaId: cita.id,
          servicioIds: serviciosDeCita.map((fila) => fila.servicioId),
        });
        selloAgregado = resultadoSello === "insertado";
      }

      if (
        input.estado === "confirmada" &&
        cita.estado === "completada" &&
        lealtadActivaPrevia
      ) {
        const resultadoSello = await eliminarSelloSiNoCanjeado(tx, {
          barberiaId,
          citaId: cita.id,
        });
        if (resultadoSello === "canjeado") {
          throw new SelloYaCanjeadoError();
        }
      }

      return {
        tipo: "ok" as const,
        citaId: updated.id,
        selloAgregado,
      };
    });

    if (resultado.tipo === "transicion") {
      return { ok: false, code: "TRANSICION_INVALIDA" };
    }

    return {
      ok: true,
      citaId: resultado.citaId,
      selloAgregado: resultado.selloAgregado || undefined,
    };
  } catch (error) {
    if (error instanceof SelloYaCanjeadoError) {
      return { ok: false, code: "LEALTAD_YA_CANJEADO" };
    }
    if (isSlotTakenError(error)) {
      return { ok: false, code: "SLOT_TOMADO" };
    }
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function editarNotasCita(
  input: EditarNotasCitaInput,
  database: Database
): Promise<AgendaActionResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (
    !uuidSchema.safeParse(input.citaId).success ||
    !z.string().max(500).safeParse(input.notas).success
  ) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [cita] = await database
    .select({ id: citas.id, barberoId: citas.barberoId })
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        eq(citas.id, input.citaId)
      )
    )
    .limit(1);

  if (!cita) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (
    !puede(context, "agenda.gestionar", {
      barberiaId,
      barberoId: cita.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  const notas = input.notas.trim();

  const [updated] = await database
    .update(citas)
    .set({ notas: notas.length > 0 ? notas : null })
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        eq(citas.id, input.citaId)
      )
    )
    .returning({ id: citas.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, citaId: updated.id };
}

export async function reprogramarCita(
  input: ReprogramarCitaInput,
  database: Database
): Promise<AgendaActionResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  const parsed = reprogramarSchema.safeParse({
    barberoId: input.barberoId,
    fecha: input.fecha,
    hora: input.hora,
  });
  if (!parsed.success || !uuidSchema.safeParse(input.citaId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [cita] = await database
    .select()
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        eq(citas.id, input.citaId)
      )
    )
    .limit(1);

  if (!cita) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (
    !puede(context, "agenda.gestionar", {
      barberiaId,
      barberoId: cita.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  if (cita.estado !== "confirmada") {
    return { ok: false, code: "TRANSICION_INVALIDA" };
  }

  const barberia = await getBarberiaById(barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (
    !puede(context, "agenda.gestionar", {
      barberiaId,
      barberoId: parsed.data.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  const barbero = await getBarberoById(
    barberiaId,
    parsed.data.barberoId,
    database
  );
  if (!barbero) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const serviciosCita = await database
    .select({
      servicioId: cita_servicios.servicioId,
      duracionMin: cita_servicios.duracionMin,
    })
    .from(cita_servicios)
    .where(eq(cita_servicios.citaId, cita.id));

  for (const servicio of serviciosCita) {
    const effective = await getServicioForBarber(
      barberiaId,
      barbero.id,
      servicio.servicioId,
      database
    );
    if (!effective) {
      return { ok: false, code: "NO_ENCONTRADO" };
    }
  }

  const inicio = localToUtc(
    parsed.data.fecha,
    parsed.data.hora,
    barberia.timezone
  );
  const duracionMin = serviciosCita.reduce(
    (total, servicio) => total + servicio.duracionMin,
    0
  );
  const parametros = resolverParametrosBarbero(barberia, barbero);

  if (esBarbero(context)) {
    const fueraDeHorario = await estaFueraDeHorario(
      barberiaId,
      barbero.id,
      parsed.data.fecha,
      parsed.data.hora,
      duracionMin,
      database
    );

    if (fueraDeHorario) {
      return { ok: false, code: "FUERA_DE_HORARIO" };
    }
  }

  const fin = calcularFin(inicio, duracionMin, parametros.bufferMin);

  try {
    const updated = await database.transaction(async (tx) => {
      const [row] = await tx
        .update(citas)
        .set({
          barberoId: barbero.id,
          inicio: inicio.toISOString(),
          fin: fin.toISOString(),
        })
        .where(
          tenantFilter(
            barberiaId,
            citas.barberiaId,
            and(
              eq(citas.id, cita.id),
              eq(citas.estado, "confirmada")
            )
          )
        )
        .returning({ id: citas.id });

      return row ?? null;
    });

    if (!updated) {
      return { ok: false, code: "TRANSICION_INVALIDA" };
    }

    return { ok: true, citaId: updated.id };
  } catch (error) {
    if (isSlotTakenError(error)) {
      return { ok: false, code: "SLOT_TOMADO" };
    }
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function crearBloqueo(
  input: CrearBloqueoInput,
  database: Database
): Promise<CrearBloqueoResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  const parsed = crearBloqueoSchema.safeParse({
    barberoId: input.barberoId ?? null,
    fechaInicio: input.fechaInicio,
    horaInicio: input.horaInicio,
    horaFin: input.horaFin,
    diaCompleto: input.diaCompleto,
    motivo: input.motivo,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const barberia = await getBarberiaById(barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const barberoId = parsed.data.barberoId ?? null;

  if (
    !puede(context, "bloqueos.gestionar", {
      barberiaId,
      barberoId,
      bloqueoGlobal: barberoId === null,
    })
  ) {
    return {
      ok: false,
      code: barberoId === null ? "NO_AUTORIZADO" : codigoDenegado(context),
    };
  }

  if (barberoId) {
    const barbero = await getBarberoById(
      barberiaId,
      barberoId,
      database
    );
    if (!barbero) {
      return { ok: false, code: "NO_ENCONTRADO" };
    }
  }

  let inicio: Date;
  let fin: Date;

  if (parsed.data.diaCompleto) {
    inicio = localToUtc(
      parsed.data.fechaInicio,
      "00:00",
      barberia.timezone
    );
    fin = localToUtc(
      addDaysToDateString(parsed.data.fechaInicio, 1),
      "00:00",
      barberia.timezone
    );
  } else {
    const horaInicio = parsed.data.horaInicio ?? "";
    const horaFin = parsed.data.horaFin ?? "";

    if (
      parseHora(horaInicio) === null ||
      parseHora(horaFin) === null
    ) {
      return { ok: false, code: "DATOS_INVALIDOS" };
    }

    inicio = localToUtc(
      parsed.data.fechaInicio,
      horaInicio,
      barberia.timezone
    );
    fin = localToUtc(
      parsed.data.fechaInicio,
      horaFin,
      barberia.timezone
    );

    if (fin.getTime() <= inicio.getTime()) {
      return { ok: false, code: "DATOS_INVALIDOS" };
    }
  }

  const motivo = parsed.data.motivo?.trim() ?? "";

  const [bloqueo] = await database
    .insert(bloqueos)
    .values({
      barberiaId: barberiaId,
      barberoId,
      inicio: inicio.toISOString(),
      fin: fin.toISOString(),
      motivo: motivo.length > 0 ? motivo : null,
    })
    .returning({ id: bloqueos.id });

  const citasAfectadas = await listCitasAfectadas(
    barberiaId,
    inicio.toISOString(),
    fin.toISOString(),
    barberoId,
    database
  );

  return { ok: true, bloqueoId: bloqueo.id, citasAfectadas };
}

export async function eliminarBloqueo(
  input: EliminarBloqueoInput,
  database: Database
): Promise<AgendaActionResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (!uuidSchema.safeParse(input.bloqueoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [bloqueo] = await database
    .select({ id: bloqueos.id, barberoId: bloqueos.barberoId })
    .from(bloqueos)
    .where(
      tenantFilter(
        barberiaId,
        bloqueos.barberiaId,
        eq(bloqueos.id, input.bloqueoId)
      )
    )
    .limit(1);

  if (!bloqueo) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (
    !puede(context, "bloqueos.gestionar", {
      barberiaId,
      barberoId: bloqueo.barberoId,
      bloqueoGlobal: bloqueo.barberoId === null,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  const [deleted] = await database
    .delete(bloqueos)
    .where(
      tenantFilter(
        barberiaId,
        bloqueos.barberiaId,
        eq(bloqueos.id, input.bloqueoId)
      )
    )
    .returning({ id: bloqueos.id });

  if (!deleted) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, bloqueoId: deleted.id };
}

export async function cancelarCitaPanel(
  input: CancelarCitaPanelInput,
  database: Database
): Promise<AgendaActionResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (!uuidSchema.safeParse(input.citaId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [cita] = await database
    .select({ id: citas.id, barberoId: citas.barberoId })
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        eq(citas.id, input.citaId)
      )
    )
    .limit(1);

  if (!cita) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (
    !puede(context, "agenda.gestionar", {
      barberiaId,
      barberoId: cita.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  const result = await cancelBookingByBusiness(
    {
      barberiaId: barberiaId,
      citaId: input.citaId,
      now: input.now,
    },
    database
  );

  if (result.ok) {
    return { ok: true, citaId: result.citaId };
  }

  switch (result.code) {
    case "CITA_NO_ENCONTRADA":
      return { ok: false, code: "NO_ENCONTRADO" };
    case "YA_CANCELADA":
    case "YA_COMPLETADA":
    case "NO_CANCELABLE":
      return { ok: false, code: "TRANSICION_INVALIDA" };
    case "DATOS_INVALIDOS":
      return { ok: false, code: "DATOS_INVALIDOS" };
    default:
      return { ok: false, code: "ERROR_INTERNO" };
  }
}
