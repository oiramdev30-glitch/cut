"use server";

import { revalidatePath } from "next/cache";

import type { Intervalo } from "@/lib/schedule";
import {
  copiarHorariosDesdeBarbero,
  reemplazarHorarios,
} from "@/server/actions/horarios";
import type { HorarioErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionContext } from "@/server/session";

export interface GuardarHorariosState {
  ok: boolean;
  error?: string;
  citasFueraDeHorario?: number;
}

export interface DiaInput {
  diaSemana: number;
  intervalos: Intervalo[];
}

function errorForCode(code: HorarioErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede administrar los horarios.";
    case "NO_ENCONTRADO":
      return "El barbero ya no existe.";
    case "HORA_INVALIDA":
      return "Las horas deben tener formato HH:mm.";
    case "INTERVALO_INVALIDO":
      return "La hora de fin debe ser mayor que la de inicio.";
    case "TRASLAPE":
      return "Los intervalos de un mismo día no pueden traslaparse.";
    case "NO_ALINEADO":
      return "Las horas deben ser múltiplos del paso de agenda.";
    case "DIA_INVALIDO":
      return "Hay un día repetido o inválido.";
    case "DATOS_INVALIDOS":
      return "Revisa los horarios.";
    default:
      return "No pudimos guardar los horarios. Inténtalo de nuevo.";
  }
}

export async function guardarHorariosAction(
  barberoId: string,
  dias: DiaInput[]
): Promise<GuardarHorariosState> {
  const result = await reemplazarHorarios(
    {
      context: await getSessionContext(),
      barberoId,
      dias,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/horarios");
  revalidatePath("/panel");

  return {
    ok: true,
    citasFueraDeHorario: result.citasFueraDeHorario,
  };
}

export async function copiarHorariosAction(
  barberoDestinoId: string,
  barberoOrigenId: string
): Promise<GuardarHorariosState> {
  const result = await copiarHorariosDesdeBarbero(
    {
      context: await getSessionContext(),
      barberoDestinoId,
      barberoOrigenId,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/horarios");
  revalidatePath("/panel");

  return {
    ok: true,
    citasFueraDeHorario: result.citasFueraDeHorario,
  };
}
