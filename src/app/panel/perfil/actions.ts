"use server";

import { revalidatePath } from "next/cache";

import type { FieldErrors } from "@/lib/form-errors";
import { actualizarPerfilBarbero } from "@/server/actions/barberos";
import type { BarberoErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionContext } from "@/server/session";

export interface PerfilFormState {
  error?: string;
  fieldErrors?: FieldErrors;
  ok?: boolean;
}

function errorForCode(code: BarberoErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "No tienes permiso para editar este perfil.";
    case "NO_ENCONTRADO":
      return "Tu perfil de barbero ya no existe.";
    case "DATOS_INVALIDOS":
      return "Escribe un nombre de 1 a 60 caracteres.";
    default:
      return "No pudimos guardar tu perfil. Inténtalo de nuevo.";
  }
}

export async function actualizarPerfilAction(
  _previousState: PerfilFormState,
  formData: FormData
): Promise<PerfilFormState> {
  const result = await actualizarPerfilBarbero(
    {
      context: await getSessionContext(),
      nombre: String(formData.get("nombre") ?? ""),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/perfil");
  revalidatePath("/panel/agenda");
  revalidatePath("/panel/horarios");
  return { ok: true };
}
