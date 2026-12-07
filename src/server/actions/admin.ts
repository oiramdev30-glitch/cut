import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import {
  barberias,
  barberos,
  invitaciones,
} from "../../db/schema";
import { normalizeMxPhone } from "../../lib/phone";
import { isReservedSlug, slugSchema } from "../../lib/slug";
import { esAdminPlataforma, registrarAuditoria } from "../admin";
import type { Database } from "../db";
import { generateToken, hashToken } from "../tokens";
import { uuidSchema } from "../validation";
import type {
  CambiarEstadoBarberiaResult,
  CrearBarberiaAdminResult,
  InvitacionDuenoResult,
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
