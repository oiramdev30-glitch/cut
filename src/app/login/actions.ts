"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { sanitizeConnectionError } from "@/db/connection-errors";
import { firstFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/lib/form-errors";
import { createClient } from "@/lib/supabase/server";
import { getDatabase } from "@/server/db";
import { upsertUsuarioDesdeAuth } from "@/server/session";

const INVALID_CREDENTIALS = "Correo o contraseña incorrectos.";
const EMAIL_NOT_CONFIRMED =
  "Tu correo aún no está confirmado. Revisa tu bandeja de entrada.";
const RATE_LIMITED =
  "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
const POST_LOGIN_ERROR = "No pudimos completar el acceso. Intenta de nuevo.";

const loginSchema = z.object({
  email: z.string().trim().email("Escribe un correo válido."),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres."),
  next: z.string().nullish(),
});

export interface LoginFormState {
  error?: string;
  fieldErrors?: FieldErrors;
}

interface SupabaseAuthErrorLike {
  code?: string | null;
  status?: number | null;
  message?: string | null;
}

function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/panel";
  }

  const pathname = next.split(/[?#]/, 1)[0];
  if (pathname === "/login" || pathname.startsWith("/login/")) {
    return "/panel";
  }

  return next;
}

function logAuthError(error: SupabaseAuthErrorLike): void {
  console.error("No se pudo iniciar sesión con Supabase.", {
    code: error.code,
    status: error.status,
    message: error.message,
  });
}

export async function loginAction(
  _previousState: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next"),
  });

  if (!parsed.success) {
    return { fieldErrors: firstFieldErrors(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    logAuthError(error);

    if (error.code === "email_not_confirmed") {
      return { error: EMAIL_NOT_CONFIRMED };
    }

    if (error.code === "over_request_rate_limit" || error.status === 429) {
      return { error: RATE_LIMITED };
    }

    return { error: INVALID_CREDENTIALS };
  }

  const user = data.user;
  if (!user) {
    console.error("Supabase inició sesión sin devolver usuario.");
    return { error: POST_LOGIN_ERROR };
  }

  try {
    const usuario = await upsertUsuarioDesdeAuth(user, getDatabase());
    if (!usuario) {
      console.error("El usuario de Supabase no tiene correo.");
      return { error: POST_LOGIN_ERROR };
    }
  } catch (error) {
    console.error("No se pudo registrar el usuario después de iniciar sesión.", {
      message: sanitizeConnectionError(error),
    });
    return { error: POST_LOGIN_ERROR };
  }

  redirect(safeNextPath(parsed.data.next));
}
