"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { firstFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/lib/form-errors";
import { isReservedSlug, slugSchema } from "@/lib/slug";
import {
  borrarNota,
  cambiarEstadoBarberia,
  cambiarPlan,
  crearBarberiaAdmin,
  crearNota,
  editarNota,
  generarInvitacionDueno,
  registrarPago,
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

export interface AdminPlanState {
  ok: boolean;
  error?: string;
  plan?: "prueba" | "basico" | "pro";
}

export interface AdminPagoState {
  ok: boolean;
  error?: string;
  pagoEstado?: "pendiente" | "pagado" | "exento";
  montoCentavos?: number | null;
  venceAt?: string | null;
}

export interface AdminNotaState {
  ok: boolean;
  error?: string;
  notaId?: string;
}

const planSchema = z.enum(["prueba", "basico", "pro"]);
const pagoEstadoSchema = z.enum(["pendiente", "pagado", "exento"]);

function revalidarBarberia(barberiaId: string): void {
  revalidatePath("/admin");
  revalidatePath(`/admin/barberias/${barberiaId}`);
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

  revalidarBarberia(barberiaId);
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

  revalidarBarberia(barberiaId);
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

  revalidarBarberia(barberiaId);
  return { ok: true, activa: result.activa };
}

export async function cambiarPlanAction(
  barberiaId: string,
  plan: string
): Promise<AdminPlanState> {
  const parsedPlan = planSchema.safeParse(plan);
  if (!parsedPlan.success) {
    return { ok: false, error: errorForAdmin("DATOS_INVALIDOS") };
  }

  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await cambiarPlan(
    {
      adminUsuarioId: admin.usuario.id,
      barberiaId,
      plan: parsedPlan.data,
    },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidarBarberia(barberiaId);
  return { ok: true, plan: result.plan };
}

export async function registrarPagoAction(
  barberiaId: string,
  pagoEstado: string,
  montoCentavos: number | null,
  venceAt: string | null
): Promise<AdminPagoState> {
  const parsedEstado = pagoEstadoSchema.safeParse(pagoEstado);
  if (!parsedEstado.success) {
    return { ok: false, error: errorForAdmin("DATOS_INVALIDOS") };
  }

  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await registrarPago(
    {
      adminUsuarioId: admin.usuario.id,
      barberiaId,
      pagoEstado: parsedEstado.data,
      montoCentavos,
      venceAt,
    },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidarBarberia(barberiaId);
  return {
    ok: true,
    pagoEstado: result.pagoEstado,
    montoCentavos: result.montoCentavos,
    venceAt: result.venceAt,
  };
}

export async function crearNotaAction(
  barberiaId: string,
  texto: string
): Promise<AdminNotaState> {
  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await crearNota(
    { adminUsuarioId: admin.usuario.id, barberiaId, texto },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidarBarberia(barberiaId);
  return { ok: true, notaId: result.notaId };
}

export async function editarNotaAction(
  barberiaId: string,
  notaId: string,
  texto: string
): Promise<AdminNotaState> {
  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await editarNota(
    { adminUsuarioId: admin.usuario.id, barberiaId, notaId, texto },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidarBarberia(barberiaId);
  return { ok: true, notaId: result.notaId };
}

export async function borrarNotaAction(
  barberiaId: string,
  notaId: string
): Promise<AdminNotaState> {
  const database = getDatabase();
  const admin = await getAdminContext(database);
  if (!admin) {
    return { ok: false, error: errorForAdmin("NO_AUTORIZADO") };
  }

  const result = await borrarNota(
    { adminUsuarioId: admin.usuario.id, barberiaId, notaId },
    database
  );

  if (!result.ok) {
    return { ok: false, error: errorForAdmin(result.code) };
  }

  revalidarBarberia(barberiaId);
  return { ok: true, notaId: result.notaId };
}
