"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { firstFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/lib/form-errors";
import { createClient } from "@/lib/supabase/server";
import {
  aceptarInvitacion,
  getInvitacionPorToken,
} from "@/server/actions/invitaciones";
import type { InvitacionErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionUser } from "@/server/session";

const registroSchema = z.object({
  email: z.string().trim().email("Escribe un correo válido."),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres."),
});

export interface RegistroInvitacionState {
  error?: string;
  message?: string;
  fieldErrors?: FieldErrors;
}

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

export async function registrarInvitacionAction(
  token: string,
  _previousState: RegistroInvitacionState,
  formData: FormData
): Promise<RegistroInvitacionState> {
  const parsed = registroSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: firstFieldErrors(parsed.error) };
  }

  const database = getDatabase();
  const invitacion = await getInvitacionPorToken(token, database);

  if (!invitacion) {
    return { error: "El acceso es por invitación." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        nombre: parsed.data.email.split("@")[0],
      },
    },
  });

  if (error) {
    console.error("No se pudo crear la cuenta con Supabase.", {
      code: error.code,
      status: error.status,
      message: error.message,
    });

    switch (error.code) {
      case "weak_password":
        return { error: "La contraseña no cumple los requisitos" };
      case "over_email_send_rate_limit":
        return { error: "Intenta de nuevo en unos minutos" };
      case "user_already_exists":
      case "email_exists":
        return {
          error:
            "Si ya tienes cuenta, inicia sesión desde la invitación",
        };
      default:
        return {
          error:
            "No pudimos crear la cuenta. Revisa los datos e inténtalo de nuevo.",
        };
    }
  }

  if (data.session) {
    redirect(`/invitacion/${token}`);
  }

  return {
    message:
      "Revisa tu correo para confirmar tu cuenta y después inicia sesión.",
  };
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
