import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import {
  barberias,
  barberos,
  invitaciones,
  notasAdmin,
  suscripciones,
} from "../../db/schema";
import { normalizeMxPhone } from "../../lib/phone";
import { isReservedSlug, slugSchema } from "../../lib/slug";
import { esAdminPlataforma, registrarAuditoria } from "../admin";
import type { Database } from "../db";
import { generateToken, hashToken } from "../tokens";
import { dateSchema, isoUtcSchema, uuidSchema } from "../validation";
import type {
  BorrarNotaAdminResult,
  CambiarEstadoBarberiaResult,
  CambiarPlanAdminResult,
  CrearBarberiaAdminResult,
  InvitacionDuenoResult,
  NotaAdminResult,
  RegistrarPagoAdminResult,
  RevocarInvitacionDuenoResult,
} from "./types";

const DIAS_EXPIRACION = 7;

const crearBarberiaAdminSchema = z.object({
  adminUsuarioId: uuidSchema,
  nombre: z.string().trim().min(2, "El nombre es obligatorio").max(120),
  slug: slugSchema,
  telefono: z.string().trim().max(30).optional(),
});

const barberiaAdminSchema = z.object({
  adminUsuarioId: uuidSchema,
  barberiaId: uuidSchema,
});

const estadoBarberiaSchema = barberiaAdminSchema.extend({
  activa: z.boolean(),
});

const planSchema = z.enum(["prueba", "basico", "pro"]);
const pagoEstadoSchema = z.enum(["pendiente", "pagado", "exento"]);
const venceAtSchema = z
  .union([isoUtcSchema, dateSchema])
  .nullable()
  .optional();

const cambiarPlanSchema = barberiaAdminSchema.extend({
  plan: planSchema,
});

const registrarPagoSchema = barberiaAdminSchema.extend({
  pagoEstado: pagoEstadoSchema,
  montoCentavos: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  venceAt: venceAtSchema,
});

const notaSchema = barberiaAdminSchema.extend({
  texto: z.string().trim().min(1).max(2000),
});

const editarNotaSchema = notaSchema.extend({
  notaId: uuidSchema,
});

const borrarNotaSchema = barberiaAdminSchema.extend({
  notaId: uuidSchema,
});

function normalizarVence(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return `${value}T23:59:59.000Z`;
  }

  return new Date(value).toISOString();
}

export interface CrearBarberiaAdminInput {
  adminUsuarioId: string;
  nombre: string;
  slug: string;
  telefono?: string;
}

export interface GenerarInvitacionDuenoInput {
  adminUsuarioId: string;
  barberiaId: string;
  now?: Date;
}

export interface RevocarInvitacionDuenoInput {
  adminUsuarioId: string;
  barberiaId: string;
  now?: Date;
}

export interface CambiarEstadoBarberiaInput {
  adminUsuarioId: string;
  barberiaId: string;
  activa: boolean;
}

function expiracionDesde(now: Date): Date {
  return new Date(now.getTime() + DIAS_EXPIRACION * 24 * 60 * 60 * 1000);
}

function getRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  return value as Record<string, unknown>;
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  const record = getRecord(error);
  const cause = getRecord(record?.cause);

  return [record, cause].some(
    (candidate) =>
      candidate?.code === "23505" &&
      candidate.constraint_name === constraint
  );
}

export async function crearBarberiaAdmin(
  input: CrearBarberiaAdminInput,
  database: Database
): Promise<CrearBarberiaAdminResult> {
  const parsed = crearBarberiaAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  if (isReservedSlug(data.slug)) {
    return { ok: false, code: "SLUG_RESERVADO" };
  }

  const telefonoTexto = data.telefono?.trim() ?? "";
  const telefono = telefonoTexto ? normalizeMxPhone(telefonoTexto) : null;
  if (telefonoTexto && !telefono) {
    return { ok: false, code: "TELEFONO_INVALIDO" };
  }

  try {
    return await database.transaction(async (tx) => {
      const [slugExistente] = await tx
        .select({ id: barberias.id })
        .from(barberias)
        .where(eq(barberias.slug, data.slug))
        .limit(1);

      if (slugExistente) {
        return { ok: false, code: "SLUG_EN_USO" as const };
      }

      const [barberia] = await tx
        .insert(barberias)
        .values({
          nombre: data.nombre,
          slug: data.slug,
          timezone: "America/Mexico_City",
          telefonoWhatsapp: telefono,
          activa: true,
        })
        .returning({ id: barberias.id, slug: barberias.slug });

      const [barbero] = await tx
        .insert(barberos)
        .values({
          barberiaId: barberia.id,
          nombre: data.nombre,
          orden: 0,
        })
        .returning({ id: barberos.id });

      await tx.insert(suscripciones).values({
        barberiaId: barberia.id,
        plan: "prueba",
        pagoEstado: "pendiente",
        actualizadaPor: data.adminUsuarioId,
      });

      const token = generateToken();
      const expiraAt = expiracionDesde(new Date());

      const [invitacion] = await tx
        .insert(invitaciones)
        .values({
          barberiaId: barberia.id,
          barberoId: barbero.id,
          email: null,
          rol: "dueno",
          tokenHash: hashToken(token),
          expiraAt: expiraAt.toISOString(),
          creadaPor: data.adminUsuarioId,
        })
        .returning({ id: invitaciones.id });

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "barberia.crear",
        barberiaId: barberia.id,
        detalle: {
          nombre: data.nombre,
          slug: barberia.slug,
          invitacionId: invitacion.id,
        },
      });

      return {
        ok: true as const,
        barberiaId: barberia.id,
        slug: barberia.slug,
        token,
        expiraAt: expiraAt.toISOString(),
      };
    });
  } catch (error) {
    if (isUniqueViolation(error, "barberias_slug_unique")) {
      return { ok: false, code: "SLUG_EN_USO" };
    }

    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function generarInvitacionDueno(
  input: GenerarInvitacionDuenoInput,
  database: Database
): Promise<InvitacionDuenoResult> {
  const parsed = barberiaAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const now = input.now ?? new Date();

  try {
    return await database.transaction(async (tx) => {
      const [barberia] = await tx
        .select({ id: barberias.id, slug: barberias.slug })
        .from(barberias)
        .where(eq(barberias.id, data.barberiaId))
        .for("update")
        .limit(1);

      if (!barberia) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      const [barbero] = await tx
        .select({
          id: barberos.id,
          usuarioId: barberos.usuarioId,
        })
        .from(barberos)
        .where(eq(barberos.barberiaId, barberia.id))
        .orderBy(asc(barberos.orden), asc(barberos.createdAt))
        .for("update")
        .limit(1);

      if (!barbero) {
        return { ok: false, code: "SIN_BARBERO_INICIAL" as const };
      }

      if (barbero.usuarioId !== null) {
        return { ok: false, code: "BARBERO_YA_LIGADO" as const };
      }

      await tx
        .update(invitaciones)
        .set({
          revocadaAt: now.toISOString(),
          updatedAt: now.toISOString(),
        })
        .where(
          and(
            eq(invitaciones.barberiaId, barberia.id),
            eq(invitaciones.rol, "dueno"),
            isNull(invitaciones.usadaAt),
            isNull(invitaciones.revocadaAt)
          )
        );

      const token = generateToken();
      const expiraAt = expiracionDesde(now);

      const [invitacion] = await tx
        .insert(invitaciones)
        .values({
          barberiaId: barberia.id,
          barberoId: barbero.id,
          email: null,
          rol: "dueno",
          tokenHash: hashToken(token),
          expiraAt: expiraAt.toISOString(),
          creadaPor: data.adminUsuarioId,
        })
        .returning({ id: invitaciones.id });

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "invitacion.dueno.generar",
        barberiaId: barberia.id,
        detalle: { invitacionId: invitacion.id },
      });

      return {
        ok: true as const,
        token,
        expiraAt: expiraAt.toISOString(),
      };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function revocarInvitacionDueno(
  input: RevocarInvitacionDuenoInput,
  database: Database
): Promise<RevocarInvitacionDuenoResult> {
  const parsed = barberiaAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const now = input.now ?? new Date();

  try {
    return await database.transaction(async (tx) => {
      const [barberia] = await tx
        .select({ id: barberias.id })
        .from(barberias)
        .where(eq(barberias.id, data.barberiaId))
        .for("update")
        .limit(1);

      if (!barberia) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      const revocadas = await tx
        .update(invitaciones)
        .set({
          revocadaAt: now.toISOString(),
          updatedAt: now.toISOString(),
        })
        .where(
          and(
            eq(invitaciones.barberiaId, barberia.id),
            eq(invitaciones.rol, "dueno"),
            isNull(invitaciones.usadaAt),
            isNull(invitaciones.revocadaAt)
          )
        )
        .returning({ id: invitaciones.id });

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "invitacion.dueno.revocar",
        barberiaId: barberia.id,
        detalle: { revocadas: revocadas.length },
      });

      return { ok: true as const, revocadas: revocadas.length };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function cambiarEstadoBarberia(
  input: CambiarEstadoBarberiaInput,
  database: Database
): Promise<CambiarEstadoBarberiaResult> {
  const parsed = estadoBarberiaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  try {
    return await database.transaction(async (tx) => {
      const [actualizada] = await tx
        .update(barberias)
        .set({
          activa: data.activa,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(barberias.id, data.barberiaId))
        .returning({ id: barberias.id, activa: barberias.activa });

      if (!actualizada) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: data.activa
          ? "barberia.reactivar"
          : "barberia.suspender",
        barberiaId: actualizada.id,
        detalle: { activa: actualizada.activa },
      });

      return { ok: true as const, activa: actualizada.activa };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export interface CambiarPlanAdminInput {
  adminUsuarioId: string;
  barberiaId: string;
  plan: "prueba" | "basico" | "pro";
}

export async function cambiarPlan(
  input: CambiarPlanAdminInput,
  database: Database
): Promise<CambiarPlanAdminResult> {
  const parsed = cambiarPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const ahora = new Date().toISOString();

  try {
    return await database.transaction(async (tx) => {
      const [barberia] = await tx
        .select({ id: barberias.id })
        .from(barberias)
        .where(eq(barberias.id, data.barberiaId))
        .for("update")
        .limit(1);

      if (!barberia) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      const [existente] = await tx
        .select({ id: suscripciones.id })
        .from(suscripciones)
        .where(eq(suscripciones.barberiaId, barberia.id))
        .limit(1);

      if (existente) {
        await tx
          .update(suscripciones)
          .set({
            plan: data.plan,
            actualizadaPor: data.adminUsuarioId,
            updatedAt: ahora,
          })
          .where(eq(suscripciones.barberiaId, barberia.id));
      } else {
        await tx.insert(suscripciones).values({
          barberiaId: barberia.id,
          plan: data.plan,
          pagoEstado: "pendiente",
          actualizadaPor: data.adminUsuarioId,
          updatedAt: ahora,
        });
      }

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "suscripcion.cambiar_plan",
        barberiaId: barberia.id,
        detalle: { plan: data.plan },
      });

      return { ok: true as const, plan: data.plan };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export interface RegistrarPagoAdminInput {
  adminUsuarioId: string;
  barberiaId: string;
  pagoEstado: "pendiente" | "pagado" | "exento";
  montoCentavos?: number | null;
  venceAt?: string | null;
}

export async function registrarPago(
  input: RegistrarPagoAdminInput,
  database: Database
): Promise<RegistrarPagoAdminResult> {
  const parsed = registrarPagoSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const ahora = new Date().toISOString();
  const montoCentavos = data.montoCentavos ?? null;
  const venceAt = normalizarVence(data.venceAt);

  try {
    return await database.transaction(async (tx) => {
      const [barberia] = await tx
        .select({ id: barberias.id })
        .from(barberias)
        .where(eq(barberias.id, data.barberiaId))
        .for("update")
        .limit(1);

      if (!barberia) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      const [existente] = await tx
        .select({ id: suscripciones.id })
        .from(suscripciones)
        .where(eq(suscripciones.barberiaId, barberia.id))
        .limit(1);

      if (existente) {
        await tx
          .update(suscripciones)
          .set({
            pagoEstado: data.pagoEstado,
            montoCentavos,
            venceAt,
            actualizadaPor: data.adminUsuarioId,
            updatedAt: ahora,
          })
          .where(eq(suscripciones.barberiaId, barberia.id));
      } else {
        await tx.insert(suscripciones).values({
          barberiaId: barberia.id,
          plan: "prueba",
          pagoEstado: data.pagoEstado,
          montoCentavos,
          venceAt,
          actualizadaPor: data.adminUsuarioId,
          updatedAt: ahora,
        });
      }

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "suscripcion.registrar_pago",
        barberiaId: barberia.id,
        detalle: { pagoEstado: data.pagoEstado, montoCentavos, venceAt },
      });

      return {
        ok: true as const,
        pagoEstado: data.pagoEstado,
        montoCentavos,
        venceAt,
      };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export interface CrearNotaAdminInput {
  adminUsuarioId: string;
  barberiaId: string;
  texto: string;
}

export async function crearNota(
  input: CrearNotaAdminInput,
  database: Database
): Promise<NotaAdminResult> {
  const parsed = notaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  try {
    return await database.transaction(async (tx) => {
      const [barberia] = await tx
        .select({ id: barberias.id })
        .from(barberias)
        .where(eq(barberias.id, data.barberiaId))
        .limit(1);

      if (!barberia) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      const [nota] = await tx
        .insert(notasAdmin)
        .values({
          barberiaId: barberia.id,
          texto: data.texto,
          creadaPor: data.adminUsuarioId,
        })
        .returning({ id: notasAdmin.id });

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "nota.crear",
        barberiaId: barberia.id,
        detalle: { notaId: nota.id },
      });

      return { ok: true as const, notaId: nota.id };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export interface EditarNotaAdminInput {
  adminUsuarioId: string;
  barberiaId: string;
  notaId: string;
  texto: string;
}

export async function editarNota(
  input: EditarNotaAdminInput,
  database: Database
): Promise<NotaAdminResult> {
  const parsed = editarNotaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  try {
    return await database.transaction(async (tx) => {
      const [actualizada] = await tx
        .update(notasAdmin)
        .set({ texto: data.texto, updatedAt: new Date().toISOString() })
        .where(
          and(
            eq(notasAdmin.id, data.notaId),
            eq(notasAdmin.barberiaId, data.barberiaId)
          )
        )
        .returning({ id: notasAdmin.id });

      if (!actualizada) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "nota.editar",
        barberiaId: data.barberiaId,
        detalle: { notaId: actualizada.id },
      });

      return { ok: true as const, notaId: actualizada.id };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export interface BorrarNotaAdminInput {
  adminUsuarioId: string;
  barberiaId: string;
  notaId: string;
}

export async function borrarNota(
  input: BorrarNotaAdminInput,
  database: Database
): Promise<BorrarNotaAdminResult> {
  const parsed = borrarNotaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (!(await esAdminPlataforma(data.adminUsuarioId, database))) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  try {
    return await database.transaction(async (tx) => {
      const [borrada] = await tx
        .delete(notasAdmin)
        .where(
          and(
            eq(notasAdmin.id, data.notaId),
            eq(notasAdmin.barberiaId, data.barberiaId)
          )
        )
        .returning({ id: notasAdmin.id });

      if (!borrada) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      await registrarAuditoria(tx, {
        adminId: data.adminUsuarioId,
        accion: "nota.borrar",
        barberiaId: data.barberiaId,
        detalle: { notaId: borrada.id },
      });

      return { ok: true as const, notaId: borrada.id };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}
