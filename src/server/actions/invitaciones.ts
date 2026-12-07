import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { barberos, invitaciones, membresias, usuarios } from "../../db/schema";
import type { Database } from "../db";
import { puede } from "../permissions";
import { getInvitacionPorTokenHash } from "../queries/invitaciones";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import { generateToken, hashToken } from "../tokens";
import { uuidSchema } from "../validation";
import type {
  AceptarInvitacionResult,
  CrearInvitacionResult,
  DesligarBarberoResult,
  InvitacionErrorCode,
} from "./types";

const DIAS_EXPIRACION = 7;

const crearInvitacionSchema = z.object({
  barberoId: uuidSchema,
  email: z.string().trim().email().max(200).nullable().optional(),
});

const tokenSchema = z.string().trim().min(20).max(200);

export interface CrearInvitacionInput {
  context: SessionContext | null;
  barberoId: string;
  email?: string | null;
  now?: Date;
}

export interface RevocarInvitacionInput {
  context: SessionContext | null;
  invitacionId: string;
}

export interface AceptarInvitacionInput {
  usuarioId: string;
  token: string;
  now?: Date;
}

export interface DesligarBarberoInput {
  context: SessionContext | null;
  barberoId: string;
}

function expiracionDesde(now: Date): Date {
  return new Date(now.getTime() + DIAS_EXPIRACION * 24 * 60 * 60 * 1000);
}

export async function crearInvitacion(
  input: CrearInvitacionInput,
  database: Database
): Promise<CrearInvitacionResult> {
  const context = input.context;

  if (
    !context ||
    !puede(context, "barberos.invitar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const parsed = crearInvitacionSchema.safeParse({
    barberoId: input.barberoId,
    email: input.email ?? null,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const barberiaId = context.membresia.barberiaId;

  const [barbero] = await database
    .select({
      id: barberos.id,
      usuarioId: barberos.usuarioId,
    })
    .from(barberos)
    .where(
      tenantFilter(
        barberiaId,
        barberos.barberiaId,
        and(eq(barberos.id, parsed.data.barberoId), isNull(barberos.archivedAt))
      )
    )
    .limit(1);

  if (!barbero) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (barbero.usuarioId) {
    return { ok: false, code: "BARBERO_YA_LIGADO" };
  }

  const token = generateToken();
  const expiraAt = expiracionDesde(input.now ?? new Date());

  const [row] = await database
    .insert(invitaciones)
    .values({
      barberiaId,
      barberoId: barbero.id,
      email: parsed.data.email ?? null,
      rol: "barbero",
      tokenHash: hashToken(token),
      expiraAt: expiraAt.toISOString(),
      creadaPor: context.usuario.id,
    })
    .returning({ id: invitaciones.id });

  return {
    ok: true,
    invitacionId: row.id,
    token,
    expiraAt: expiraAt.toISOString(),
  };
}

export async function revocarInvitacion(
  input: RevocarInvitacionInput,
  database: Database
): Promise<{ ok: true } | { ok: false; code: InvitacionErrorCode }> {
  const context = input.context;

  if (
    !context ||
    !puede(context, "barberos.invitar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  if (!uuidSchema.safeParse(input.invitacionId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const [updated] = await database
    .update(invitaciones)
    .set({
      revocadaAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        context.membresia.barberiaId,
        invitaciones.barberiaId,
        and(
          eq(invitaciones.id, input.invitacionId),
          isNull(invitaciones.usadaAt),
          isNull(invitaciones.revocadaAt)
        )
      )
    )
    .returning({ id: invitaciones.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true };
}

export async function getInvitacionPorToken(
  token: string,
  database: Database,
  now: Date = new Date()
) {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return null;
  }

  return getInvitacionPorTokenHash(hashToken(parsed.data), now, database);
}

export async function aceptarInvitacion(
  input: AceptarInvitacionInput,
  database: Database
): Promise<AceptarInvitacionResult> {
  const parsed = tokenSchema.safeParse(input.token);
  if (!parsed.success || !uuidSchema.safeParse(input.usuarioId).success) {
    return { ok: false, code: "INVITACION_INVALIDA" };
  }

  const now = input.now ?? new Date();
  const tokenHash = hashToken(parsed.data);

  try {
    return await database.transaction(async (tx) => {
      const [usuario] = await tx
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(eq(usuarios.id, input.usuarioId))
        .for("update")
        .limit(1);

      if (!usuario) {
        return { ok: false, code: "USUARIO_NO_ENCONTRADO" as const };
      }

      const [invitacion] = await tx
        .select({
          id: invitaciones.id,
          barberiaId: invitaciones.barberiaId,
          barberoId: invitaciones.barberoId,
          rol: invitaciones.rol,
          expiraAt: invitaciones.expiraAt,
          usadaAt: invitaciones.usadaAt,
          revocadaAt: invitaciones.revocadaAt,
        })
        .from(invitaciones)
        .where(eq(invitaciones.tokenHash, tokenHash))
        .for("update")
        .limit(1);

      if (
        !invitacion ||
        invitacion.usadaAt !== null ||
        invitacion.revocadaAt !== null ||
        new Date(invitacion.expiraAt).getTime() <= now.getTime()
      ) {
        return { ok: false, code: "INVITACION_INVALIDA" as const };
      }

      const [barbero] = await tx
        .select({
          id: barberos.id,
          usuarioId: barberos.usuarioId,
        })
        .from(barberos)
        .where(
          and(
            eq(barberos.id, invitacion.barberoId),
            eq(barberos.barberiaId, invitacion.barberiaId)
          )
        )
        .for("update")
        .limit(1);

      if (!barbero) {
        return { ok: false, code: "INVITACION_INVALIDA" as const };
      }

      if (barbero.usuarioId !== null) {
        return { ok: false, code: "BARBERO_YA_LIGADO" as const };
      }

      const [membresiaExistente] = await tx
        .select({ barberiaId: membresias.barberiaId })
        .from(membresias)
        .where(eq(membresias.usuarioId, usuario.id))
        .limit(1);

      if (membresiaExistente) {
        return { ok: false, code: "USUARIO_YA_TIENE_BARBERIA" as const };
      }

      await tx.insert(membresias).values({
        barberiaId: invitacion.barberiaId,
        usuarioId: usuario.id,
        rol: invitacion.rol === "dueno" ? 0 : 1,
      });

      const [barberoLigado] = await tx
        .update(barberos)
        .set({
          usuarioId: usuario.id,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(barberos.id, invitacion.barberoId),
            eq(barberos.barberiaId, invitacion.barberiaId),
            isNull(barberos.usuarioId)
          )
        )
        .returning({ id: barberos.id });

      if (!barberoLigado) {
        throw new Error("BARBERO_YA_LIGADO");
      }

      const [invitacionUsada] = await tx
        .update(invitaciones)
        .set({
          usadaAt: now.toISOString(),
          updatedAt: now.toISOString(),
        })
        .where(
          and(
            eq(invitaciones.id, invitacion.id),
            isNull(invitaciones.usadaAt),
            isNull(invitaciones.revocadaAt)
          )
        )
        .returning({ id: invitaciones.id });

      if (!invitacionUsada) {
        throw new Error("INVITACION_INVALIDA");
      }

      return {
        ok: true as const,
        barberiaId: invitacion.barberiaId,
        barberoId: barberoLigado.id,
      };
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "BARBERO_YA_LIGADO") {
        return { ok: false, code: "BARBERO_YA_LIGADO" };
      }
      if (error.message === "INVITACION_INVALIDA") {
        return { ok: false, code: "INVITACION_INVALIDA" };
      }
    }
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function desligarBarbero(
  input: DesligarBarberoInput,
  database: Database
): Promise<DesligarBarberoResult> {
  const context = input.context;

  if (
    !context ||
    !puede(context, "barberos.desligar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  if (!uuidSchema.safeParse(input.barberoId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const barberiaId = context.membresia.barberiaId;

  try {
    return await database.transaction(async (tx) => {
      const [barbero] = await tx
        .select({
          id: barberos.id,
          usuarioId: barberos.usuarioId,
        })
        .from(barberos)
        .where(
          tenantFilter(
            barberiaId,
            barberos.barberiaId,
            eq(barberos.id, input.barberoId)
          )
        )
        .for("update")
        .limit(1);

      if (!barbero || !barbero.usuarioId) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      const [membresia] = await tx
        .select({ usuarioId: membresias.usuarioId, rol: membresias.rol })
        .from(membresias)
        .where(
          and(
            eq(membresias.barberiaId, barberiaId),
            eq(membresias.usuarioId, barbero.usuarioId)
          )
        )
        .for("update")
        .limit(1);

      if (!membresia || membresia.rol !== 1) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      await tx
        .delete(membresias)
        .where(
          and(
            eq(membresias.barberiaId, barberiaId),
            eq(membresias.usuarioId, barbero.usuarioId),
            eq(membresias.rol, 1)
          )
        );

      const [updated] = await tx
        .update(barberos)
        .set({ usuarioId: null, updatedAt: new Date().toISOString() })
        .where(
          and(
            eq(barberos.id, barbero.id),
            eq(barberos.barberiaId, barberiaId)
          )
        )
        .returning({ id: barberos.id });

      if (!updated) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      return { ok: true as const, barberoId: updated.id };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}
