"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { firstFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/lib/form-errors";
import { createClient } from "@/lib/supabase/server";

const registroSchema = z.object({
  email: z.string().trim().email("Escribe un correo válido."),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres."),
});

export interface RegistroFormState {
  error?: string;
  message?: string;
  fieldErrors?: FieldErrors;
}

export async function registroAction(
  _previousState: RegistroFormState,
  formData: FormData
): Promise<RegistroFormState> {
  const parsed = registroSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  const nextRaw = formData.get("next");
  const next =
    typeof nextRaw === "string" &&
    nextRaw.startsWith("/") &&
    !nextRaw.startsWith("//")
      ? nextRaw
      : "/panel";

  if (!parsed.success) {
    return { fieldErrors: firstFieldErrors(parsed.error) };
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
    return {
      error:
        "No pudimos crear la cuenta. Revisa los datos e inténtalo de nuevo.",
    };
  }

  if (data.session) {
    redirect(next);
  }

  return {
    message:
      "Revisa tu correo para confirmar tu cuenta y después inicia sesión.",
  };
}
