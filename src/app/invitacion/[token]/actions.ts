"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { aceptarInvitacion } from "@/server/actions/invitaciones";
import type { InvitacionErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionUser } from "@/server/session";

export interface AceptarInvitacionState {
  ok: boolean;
  error?: string;
}

function errorForCode(code: InvitacionErrorCode): string {
  switch (code) {
    case "INVITACION_INVALIDA":
      return "La invitación no es válida o ya expiró.";
    case "BARBERO_YA_LIGADO":
      return "Ese barbero ya fue vinculado a otro usuario.";
    case "USUARIO_YA_TIENE_BARBERIA":
      return "Tu usuario ya pertenece a una barbería.";
    case "USUARIO_NO_ENCONTRADO":
      return "No encontramos tu usuario. Vuelve a iniciar sesión.";
    case "NO_AUTORIZADO":
      return "No tienes permiso para aceptar esta invitación.";
    default:
      return "No pudimos aceptar la invitación. Inténtalo de nuevo.";
  }
}

export async function aceptarInvitacionAction(
  token: string
): Promise<AceptarInvitacionState> {
  const usuario = await getSessionUser();

  if (!usuario) {
    return {
      ok: false,
      error: "Inicia sesión para aceptar la invitación.",
    };
  }

  const result = await aceptarInvitacion(
    { usuarioId: usuario.id, token },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");
  revalidatePath("/panel/horarios");
  redirect("/panel/agenda");
}
