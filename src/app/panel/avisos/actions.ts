"use server";

import { revalidatePath } from "next/cache";

import {
  actualizarAviso,
  alternarAvisoActivo,
  crearAviso,
  eliminarAviso,
} from "@/server/actions/avisos";
import type { AvisoErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionContext } from "@/server/session";

export interface AvisoFormState {
  ok?: boolean;
  avisoId?: string;
  error?: string;
}

export interface AvisoAccionState {
  ok?: boolean;
  error?: string;
}

function errorForCode(code: AvisoErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede gestionar los avisos.";
    case "NO_ENCONTRADO":
      return "No encontramos el aviso.";
    case "FECHAS_INVALIDAS":
      return "La fecha de fin debe ser igual o posterior a la fecha de inicio.";
    case "DATOS_INVALIDOS":
      return "Revisa el aviso: el texto debe tener entre 1 y 200 caracteres y las fechas deben ser válidas.";
    default:
      return "No pudimos guardar el aviso. Inténtalo de nuevo.";
  }
}

function leerTexto(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  return typeof value === "string" ? value : null;
}

function leerTipo(formData: FormData): "info" | "importante" | null {
  const value = formData.get("tipo");
  if (value === "info" || value === "importante") {
    return value;
  }
  return null;
}

export async function crearAvisoAction(
  _previousState: AvisoFormState,
  formData: FormData
): Promise<AvisoFormState> {
  const tipo = leerTipo(formData);
  if (!tipo) {
    return { error: errorForCode("DATOS_INVALIDOS") };
  }

  const result = await crearAviso(
    {
      context: await getSessionContext(),
      texto: leerTexto(formData, "texto") ?? "",
      tipo,
      inicioFecha: leerTexto(formData, "inicioFecha"),
      finFecha: leerTexto(formData, "finFecha"),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/avisos");
  revalidatePath("/panel");
  return { ok: true, avisoId: result.avisoId };
}

export async function actualizarAvisoAction(
  _previousState: AvisoFormState,
  formData: FormData
): Promise<AvisoFormState> {
  const tipo = leerTipo(formData);
  if (!tipo) {
    return { error: errorForCode("DATOS_INVALIDOS") };
  }

  const result = await actualizarAviso(
    {
      context: await getSessionContext(),
      avisoId: leerTexto(formData, "avisoId") ?? "",
      texto: leerTexto(formData, "texto") ?? "",
      tipo,
      inicioFecha: leerTexto(formData, "inicioFecha"),
      finFecha: leerTexto(formData, "finFecha"),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/avisos");
  revalidatePath("/panel");
  return { ok: true, avisoId: result.avisoId };
}

export async function alternarAvisoAction(
  avisoId: string
): Promise<AvisoAccionState> {
  const result = await alternarAvisoActivo(
    {
      context: await getSessionContext(),
      avisoId,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/avisos");
  revalidatePath("/panel");
  return { ok: true };
}

export async function eliminarAvisoAction(
  avisoId: string
): Promise<AvisoAccionState> {
  const result = await eliminarAviso(
    {
      context: await getSessionContext(),
      avisoId,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/avisos");
  revalidatePath("/panel");
  return { ok: true };
}
