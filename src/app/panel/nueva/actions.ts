"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { firstFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/lib/form-errors";
import { normalizeMxPhone } from "@/lib/phone";
import { isReservedSlug, slugSchema } from "@/lib/slug";
import { crearBarberia } from "@/server/actions";
import type { CreateBarberiaErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getMembresia, getSessionUser } from "@/server/session";

const nuevaBarberiaSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe el nombre de la barbería.")
    .max(120, "El nombre es demasiado largo."),
  slug: slugSchema,
  telefono: z
    .string()
    .trim()
    .min(1, "Escribe el WhatsApp de la barbería.")
    .max(30, "El WhatsApp es demasiado largo."),
  direccion: z
    .string()
    .trim()
    .max(200, "La dirección es demasiado larga.")
    .optional(),
});

export interface NuevaBarberiaFormState {
  error?: string;
  fieldErrors?: FieldErrors;
}

function errorForCode(code: CreateBarberiaErrorCode): NuevaBarberiaFormState {
  switch (code) {
    case "SLUG_EN_USO":
      return {
        fieldErrors: {
          slug: "Ese enlace ya está en uso. Prueba con otro.",
        },
      };
    case "SLUG_RESERVADO":
      return {
        fieldErrors: {
          slug: "Ese enlace está reservado. Prueba con otro.",
        },
      };
    case "TELEFONO_INVALIDO":
      return {
        fieldErrors: {
          telefono: "Escribe un WhatsApp válido de 10 dígitos.",
        },
      };
    case "YA_TIENE_BARBERIA":
      return { error: "Ya tienes una barbería creada." };
    case "USUARIO_NO_ENCONTRADO":
      return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };
    default:
      return {
        error: "No pudimos crear la barbería. Inténtalo de nuevo.",
      };
  }
}

export async function crearBarberiaAction(
  _previousState: NuevaBarberiaFormState,
  formData: FormData
): Promise<NuevaBarberiaFormState> {
  const parsed = nuevaBarberiaSchema.safeParse({
    nombre: formData.get("nombre"),
    slug: formData.get("slug"),
    telefono: formData.get("telefono"),
    direccion: formData.get("direccion") || undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: firstFieldErrors(parsed.error) };
  }

  const data = parsed.data;

  if (isReservedSlug(data.slug)) {
    return errorForCode("SLUG_RESERVADO");
  }

  const telefono = normalizeMxPhone(data.telefono);
  if (!telefono) {
    return errorForCode("TELEFONO_INVALIDO");
  }

  const usuario = await getSessionUser();
  if (!usuario) {
    redirect("/login");
  }

  const database = getDatabase();
  const membresia = await getMembresia(usuario.id, database);
  if (membresia) {
    redirect("/panel");
  }

  const result = await crearBarberia(
    {
      usuarioId: usuario.id,
      nombre: data.nombre,
      slug: data.slug,
      telefono: data.telefono,
      direccion: data.direccion,
    },
    database
  );

  if (!result.ok) {
    return errorForCode(result.code);
  }

  redirect(`/panel?creada=${encodeURIComponent(result.slug)}`);
}
