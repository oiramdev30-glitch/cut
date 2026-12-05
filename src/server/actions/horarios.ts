import { and, asc, eq, gte, isNull } from "drizzle-orm";
import { z } from "zod";

import { barberos, citas, horarios_trabajo } from "../../db/schema";
import type { Intervalo } from "../../lib/schedule";
import { parseHora, validarIntervalos } from "../../lib/schedule";
import { now as currentTime, utcToLocal } from "../../lib/time";
import type { Database } from "../db";
import { requireDueno } from "../panel-context";
import { getBarberiaById } from "../queries/barberias";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import type { HorarioResult } from "./types";

const intervaloSchema = z.object({
  inicio: z.string(),
  fin: z.string(),
});

const diaSchema = z.object({
  diaSemana: z.number().int().min(0).max(6),
  intervalos: z.array(intervaloSchema),
});

const diasSchema = z.array(diaSchema);

export interface DiaHorarioInput {
  diaSemana: number;
  intervalos: Intervalo[];
}

export interface ReemplazarHorariosInput {
  context: SessionContext | null;
  barberoId: string;
  dias: DiaHorarioInput[];
  now?: Date;
}

export interface CopiarHorariosInput {
  context: SessionContext | null;
  barberoDestinoId: string;
  barberoOrigenId: string;
  now?: Date;
}

export type HorarioPorDia = Record<number, Intervalo[]>;

export async function calcularCitasFueraDeHorario(
  barberiaId: string,
  barberoId: string,
  horarioPorDia: HorarioPorDia,
  timezone: string,
  now: Date,
  database: Database
): Promise<number> {
  const filas = await database
    .select({ inicio: citas.inicio, fin: citas.fin })
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        and(
          eq(citas.barberoId, barberoId),
          eq(citas.estado, "confirmada"),
          gte(citas.inicio, now.toISOString())
        )
      )
    );

  let fuera = 0;

  for (const fila of filas) {
    const inicio = new Date(fila.inicio);
    const fin = new Date(fila.fin);
    const localInicio = utcToLocal(inicio, timezone);
    const localFin = utcToLocal(fin, timezone);

    const dia = new Date(`${localInicio.fecha}T00:00:00Z`).getUTCDay();
    const intervalos = horarioPorDia[dia] ?? [];

    const inicioMin = parseHora(localInicio.hora);
    const finMin = parseHora(localFin.hora);
    const mismoDia = localFin.fecha === localInicio.fecha;

    const dentro =
      mismoDia &&
      inicioMin !== null &&
      finMin !== null &&
      intervalos.some((intervalo) => {
        const inicioIntervalo = parseHora(intervalo.inicio);
        const finIntervalo = parseHora(intervalo.fin);

        return (
          inicioIntervalo !== null &&
          finIntervalo !== null &&
          inicioMin >= inicioIntervalo &&
          finMin <= finIntervalo
        );
      });

    if (!dentro) {
      fuera += 1;
    }
  }

  return fuera;
}

export async function reemplazarHorarios(
  input: ReemplazarHorariosInput,
  database: Database
): Promise<HorarioResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  if (!z.string().uuid().safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const parsed = diasSchema.safeParse(input.dias);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const dias = parsed.data;
  const vistos = new Set<number>();

  for (const dia of dias) {
    if (vistos.has(dia.diaSemana)) {
      return { ok: false, code: "DIA_INVALIDO" };
    }
    vistos.add(dia.diaSemana);
  }

  const barberia = await getBarberiaById(access.barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const [barbero] = await database
    .select({ id: barberos.id })
    .from(barberos)
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        and(eq(barberos.id, input.barberoId), isNull(barberos.archivedAt))
      )
    )
    .limit(1);

  if (!barbero) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const horarioPorDia: HorarioPorDia = {};

  for (const dia of dias) {
    const validacion = validarIntervalos(dia.intervalos, barberia.pasoAgendaMin);

    if (!validacion.ok) {
      return { ok: false, code: validacion.code };
    }

    horarioPorDia[dia.diaSemana] = validacion.intervalos;
  }

  try {
    await database.transaction(async (tx) => {
      await tx
        .delete(horarios_trabajo)
        .where(
          tenantFilter(
            access.barberiaId,
            horarios_trabajo.barberiaId,
            eq(horarios_trabajo.barberoId, barbero.id)
          )
        );

      const valores = dias.flatMap((dia) =>
        horarioPorDia[dia.diaSemana].map((intervalo) => ({
          barberiaId: access.barberiaId,
          barberoId: barbero.id,
          diaSemana: dia.diaSemana,
          horaInicio: intervalo.inicio,
          horaFin: intervalo.fin,
        }))
      );

      if (valores.length > 0) {
        await tx.insert(horarios_trabajo).values(valores);
      }
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }

  const citasFueraDeHorario = await calcularCitasFueraDeHorario(
    access.barberiaId,
    barbero.id,
    horarioPorDia,
    barberia.timezone,
    input.now ?? currentTime(),
    database
  );

  return { ok: true, citasFueraDeHorario };
}

export async function copiarHorariosDesdeBarbero(
  input: CopiarHorariosInput,
  database: Database
): Promise<HorarioResult> {
  const access = requireDueno(input.context);
  if (!access.ok) {
    return access;
  }

  const uuid = z.string().uuid();
  if (
    !uuid.safeParse(input.barberoDestinoId).success ||
    !uuid.safeParse(input.barberoOrigenId).success
  ) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  if (input.barberoDestinoId === input.barberoOrigenId) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [origen] = await database
    .select({ id: barberos.id })
    .from(barberos)
    .where(
      tenantFilter(
        access.barberiaId,
        barberos.barberiaId,
        eq(barberos.id, input.barberoOrigenId)
      )
    )
    .limit(1);

  if (!origen) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const filas = await database
    .select()
    .from(horarios_trabajo)
    .where(
      tenantFilter(
        access.barberiaId,
        horarios_trabajo.barberiaId,
        eq(horarios_trabajo.barberoId, origen.id)
      )
    )
    .orderBy(asc(horarios_trabajo.diaSemana), asc(horarios_trabajo.horaInicio));

  const dias: DiaHorarioInput[] = [];

  for (let diaSemana = 0; diaSemana <= 6; diaSemana += 1) {
    dias.push({
      diaSemana,
      intervalos: filas
        .filter((fila) => fila.diaSemana === diaSemana)
        .map((fila) => ({ inicio: fila.horaInicio, fin: fila.horaFin })),
    });
  }

  return reemplazarHorarios(
    {
      context: input.context,
      barberoId: input.barberoDestinoId,
      dias,
      now: input.now,
    },
    database
  );
}
