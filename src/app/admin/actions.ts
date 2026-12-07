"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { firstFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/lib/form-errors";
import { isReservedSlug, slugSchema } from "@/lib/slug";
import {
  cambiarEstadoBarberia,
  crearBarberiaAdmin,
  generarInvitacionDueno,
  revocarInvitacionDueno,
} from "@/server/actions/admin";
import type { AdminErrorCode } from "@/server/actions/types";
import { getAdminContext } from "@/server/admin";
import { getDatabase } from "@/server/db";

const crearBarberiaSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe el nombre de la barbería.")
    .max(120, "El nombre es demasiado largo."),
  slug: slugSchema,
  telefono: z
    .string()
    .trim()
    .max(30, "El WhatsApp es demasiado largo.")
    .optional(),
});

export interface AdminCrearFormState {
  error?: string;
  fieldErrors?: FieldErrors;
  ok?: boolean;
  slug?: string;
  token?: string;
  expiraAt?: string;
}

export interface AdminInvitacionState {
  ok: boolean;
  error?: string;
  token?: string;
  expiraAt?: string;
  revocadas?: number;
}

export interface AdminEstadoState {
  ok: boolean;
  error?: string;
  activa?: boolean;
}

function errorForAdmin(code: AdminErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo un administrador de plataforma puede hacer esto.";
    case "SLUG_RESERVADO":
      return "Ese enlace está reservado. Prueba con otro.";
    case "SLUG_EN_USO":
      return "Ese enlace ya está en uso. Prueba con otro.";
    case "TELEFONO_INVALIDO":
      return "Escribe un WhatsApp válido de 10 dígitos.";
    case "NO_ENCONTRADO":
      return "La barbería ya no existe.";
    case "SIN_BARBERO_INICIAL":
      return "La barbería no tiene un barbero inicial para invitar.";
    case "BARBERO_YA_LIGADO":
      return "El barbero inicial ya tiene un usuario vinculado.";
    case "DATOS_INVALIDOS":
      return "Revisa los datos e inténtalo de nuevo.";
    default:
      return "No pudimos completar la operación. Inténtalo de nuevo.";
  }
}

export async function crearBarberiaAdminAction(
  _previousState: AdminCrearFormState,
  formData: FormData
): Promise<AdminCrearFormState> {
  const parsed = crearBarberiaSchema.safeParse({
    nombre: formData.get("nombre"),
    slug: formData.get("slug"),
    telefono: formData.get("telefono") || undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: firstFieldErrors(parsed.error) };
  }

  if (isReservedSlug(parsed.data.slug)) {
    return { fieldErrors: { slug: errorForAdmin("SLUG_RESERVADO") } };
  }

  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await crearBarberiaAdmin(
    {
      adminUsuarioId: admin.usuario.id,
      nombre: parsed.data.nombre,
      slug: parsed.data.slug,
      telefono: parsed.data.telefono,
    },
    database
  );

  if (!result.ok) {
    return { error: errorForAdmin(result.code) };
  }

  revalidatePath("/admin");

  return {
    ok: true,
    slug: result.slug,
    token: result.token,
    expiraAt: result.expiraAt,
  };
}

export async function generarInvitacionAction(
  barberiaId: string
): Promise<AdminInvitacionState> {
  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await generarInvitacionDueno(
    { adminUsuarioId: admin.usuario.id, barberiaId },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidatePath("/admin");
  return { ok: true, token: result.token, expiraAt: result.expiraAt };
}

export async function revocarInvitacionAction(
  barberiaId: string
): Promise<AdminInvitacionState> {
  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await revocarInvitacionDueno(
    { adminUsuarioId: admin.usuario.id, barberiaId },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidatePath("/admin");
  return { ok: true, revocadas: result.revocadas };
}

export async function cambiarEstadoAction(
  barberiaId: string,
  activa: boolean
): Promise<AdminEstadoState> {
  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await cambiarEstadoBarberia(
    { adminUsuarioId: admin.usuario.id, barberiaId, activa },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidatePath("/admin");
  return { ok: true, activa: result.activa };
}
