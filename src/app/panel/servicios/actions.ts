"use server";

import { revalidatePath } from "next/cache";

import type { FieldErrors } from "@/lib/form-errors";
import {
  actualizarServicio,
  alternarServicioActivo,
  archivarServicio,
  crearServicio,
  restaurarServicio,
} from "@/server/actions/servicios";
import type { ServicioErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionContext } from "@/server/session";

export interface ServicioFormState {
  error?: string;
  fieldErrors?: FieldErrors;
  ok?: boolean;
}

function errorForCode(code: ServicioErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede administrar los servicios.";
    case "NO_ENCONTRADO":
      return "El servicio ya no existe.";
    case "DURACION_INVALIDA":
      return "La duración debe ser múltiplo del paso de agenda y estar entre 5 y 480 minutos.";
    case "PRECIO_INVALIDO":
      return "Escribe un precio válido, sin negativos y con máximo dos decimales.";
    case "DATOS_INVALIDOS":
      return "Revisa los datos del servicio.";
    default:
      return "No pudimos guardar el servicio. Inténtalo de nuevo.";
  }
}

function leerNumero(value: FormDataEntryValue | null, fallback = 0): number {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) {
    return fallback;
  }

  return Number(text);
}

export async function crearServicioAction(
  _previousState: ServicioFormState,
  formData: FormData
): Promise<ServicioFormState> {
  const context = await getSessionContext();
  const result = await crearServicio(
    {
      context,
      nombre: String(formData.get("nombre") ?? ""),
      duracionMin: leerNumero(formData.get("duracionMin")),
      precio: String(formData.get("precio") ?? ""),
      orden: leerNumero(formData.get("orden")),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/servicios");
  revalidatePath("/panel");
  return { ok: true };
}

export async function actualizarServicioAction(
  _previousState: ServicioFormState,
  formData: FormData
): Promise<ServicioFormState> {
  const context = await getSessionContext();
  const result = await actualizarServicio(
    {
      context,
      servicioId: String(formData.get("servicioId") ?? ""),
      nombre: String(formData.get("nombre") ?? ""),
      duracionMin: leerNumero(formData.get("duracionMin")),
      precio: String(formData.get("precio") ?? ""),
      orden: leerNumero(formData.get("orden")),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/servicios");
  return { ok: true };
}

export interface ServicioAccionState {
  ok: boolean;
  error?: string;
}

export async function alternarServicioAction(
  servicioId: string
): Promise<ServicioAccionState> {
  const result = await alternarServicioActivo(
    { context: await getSessionContext(), servicioId },
    getDatabase()
  );

  revalidatePath("/panel/servicios");
  revalidatePath("/panel");

  return result.ok ? { ok: true } : { ok: false, error: errorForCode(result.code) };
}

export async function archivarServicioAction(
  servicioId: string
): Promise<ServicioAccionState> {
  const result = await archivarServicio(
    { context: await getSessionContext(), servicioId },
    getDatabase()
  );

  revalidatePath("/panel/servicios");
  revalidatePath("/panel");

  return result.ok ? { ok: true } : { ok: false, error: errorForCode(result.code) };
}

export async function restaurarServicioAction(
  servicioId: string
): Promise<ServicioAccionState> {
  const result = await restaurarServicio(
    { context: await getSessionContext(), servicioId },
    getDatabase()
  );

  revalidatePath("/panel/servicios");
  revalidatePath("/panel");

  return result.ok ? { ok: true } : { ok: false, error: errorForCode(result.code) };
}
