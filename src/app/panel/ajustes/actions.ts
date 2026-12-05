"use server";

import { revalidatePath } from "next/cache";

import type { FieldErrors } from "@/lib/form-errors";
import { actualizarAjustes } from "@/server/actions/ajustes";
import type { AjustesErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionContext } from "@/server/session";

export interface AjustesFormState {
  error?: string;
  fieldErrors?: FieldErrors;
  ok?: boolean;
}

function errorForCode(code: AjustesErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede cambiar los ajustes.";
    case "NO_ENCONTRADO":
      return "No encontramos tu barbería.";
    case "TELEFONO_INVALIDO":
      return "Escribe un WhatsApp válido de 10 dígitos.";
    case "DATOS_INVALIDOS":
      return "Revisa los ajustes: hay un valor fuera de rango.";
    default:
      return "No pudimos guardar los ajustes. Inténtalo de nuevo.";
  }
}

function leerNumero(value: FormDataEntryValue | null, fallback = 0): number {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) {
    return fallback;
  }

  return Number(text);
}

export async function actualizarAjustesAction(
  _previousState: AjustesFormState,
  formData: FormData
): Promise<AjustesFormState> {
  const result = await actualizarAjustes(
    {
      context: await getSessionContext(),
      nombre: String(formData.get("nombre") ?? ""),
      telefono: String(formData.get("telefono") ?? ""),
      direccion: String(formData.get("direccion") ?? ""),
      pasoAgendaMin: leerNumero(formData.get("pasoAgendaMin"), 15),
      antelacionMinMin: leerNumero(formData.get("antelacionMinMin")),
      anticipacionMaxDias: leerNumero(formData.get("anticipacionMaxDias")),
      bufferMin: leerNumero(formData.get("bufferMin")),
      horasLimiteCancelacion: leerNumero(
        formData.get("horasLimiteCancelacion")
      ),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/ajustes");
  revalidatePath("/panel");
  return { ok: true };
}
