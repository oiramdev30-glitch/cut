import { and, eq, gte, isNull } from "drizzle-orm";
import { z } from "zod";

import { barberos, citas, horarios_trabajo } from "../../db/schema";
import { resolverParametrosBarbero } from "../../lib/availability";
import type { Intervalo } from "../../lib/schedule";
import { parseHora, validarIntervalos } from "../../lib/schedule";
import { now as currentTime, utcToLocal } from "../../lib/time";
import type { Database } from "../db";
import { codigoDenegado, puede } from "../permissions";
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
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (!z.string().uuid().safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  if (
    !puede(context, "horarios.editar", {
      barberiaId,
      barberoId: input.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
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

  const barberia = await getBarberiaById(barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const [barbero] = await database
    .select({
      id: barberos.id,
      bufferMin: barberos.bufferMin,
      pasoAgendaMin: barberos.pasoAgendaMin,
    })
    .from(barberos)
    .where(
      tenantFilter(
        barberiaId,
        barberos.barberiaId,
        and(eq(barberos.id, input.barberoId), isNull(barberos.archivedAt))
      )
    )
    .limit(1);

  if (!barbero) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const parametros = resolverParametrosBarbero(barberia, barbero);
  const horarioPorDia: HorarioPorDia = {};

  for (const dia of dias) {
    const validacion = validarIntervalos(dia.intervalos, parametros.pasoMin);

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
            barberiaId,
            horarios_trabajo.barberiaId,
            eq(horarios_trabajo.barberoId, barbero.id)
          )
        );

      const valores = dias.flatMap((dia) =>
        horarioPorDia[dia.diaSemana].map((intervalo) => ({
          barberiaId: barberiaId,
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
    barberiaId,
    barbero.id,
    horarioPorDia,
    barberia.timezone,
    input.now ?? currentTime(),
    database
  );

  return { ok: true, citasFueraDeHorario };
}

