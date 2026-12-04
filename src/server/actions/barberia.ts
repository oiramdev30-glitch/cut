import { eq } from "drizzle-orm";
import { z } from "zod";

import { barberias, barberos, membresias, usuarios } from "../../db/schema";
import { normalizeMxPhone } from "../../lib/phone";
import { isReservedSlug, slugSchema } from "../../lib/slug";
import type { Database } from "../db";
import type { CreateBarberiaResult } from "./types";

const crearBarberiaSchema = z.object({
  usuarioId: z.string().uuid("Usuario inválido"),
  nombre: z.string().trim().min(2, "El nombre es obligatorio").max(120),
  slug: slugSchema,
  telefono: z.string().trim().min(1, "El WhatsApp es obligatorio").max(30),
  direccion: z.string().trim().max(200).optional(),
});

export interface CrearBarberiaInput {
  usuarioId: string;
  nombre: string;
  slug: string;
  telefono: string;
  direccion?: string;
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

export async function crearBarberia(
  input: CrearBarberiaInput,
  database: Database
): Promise<CreateBarberiaResult> {
  const parsed = crearBarberiaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (isReservedSlug(data.slug)) {
    return { ok: false, code: "SLUG_RESERVADO" };
  }

  const telefono = normalizeMxPhone(data.telefono);
  if (!telefono) {
    return { ok: false, code: "TELEFONO_INVALIDO" };
  }

  try {
    return await database.transaction(async (tx) => {
      const [usuario] = await tx
        .select({ id: usuarios.id, nombre: usuarios.nombre })
        .from(usuarios)
        .where(eq(usuarios.id, data.usuarioId))
        .for("update")
        .limit(1);

      if (!usuario) {
        return { ok: false, code: "USUARIO_NO_ENCONTRADO" };
      }

      const [membresiaExistente] = await tx
        .select({ barberiaId: membresias.barberiaId })
        .from(membresias)
        .where(eq(membresias.usuarioId, usuario.id))
        .limit(1);

      if (membresiaExistente) {
        return { ok: false, code: "YA_TIENE_BARBERIA" };
      }

      const [slugExistente] = await tx
        .select({ id: barberias.id })
        .from(barberias)
        .where(eq(barberias.slug, data.slug))
        .limit(1);

      if (slugExistente) {
        return { ok: false, code: "SLUG_EN_USO" };
      }

      const [barberia] = await tx
        .insert(barberias)
        .values({
          nombre: data.nombre,
          slug: data.slug,
          timezone: "America/Mexico_City",
          telefonoWhatsapp: telefono,
          direccion: data.direccion?.trim() || null,
        })
        .returning({ id: barberias.id, slug: barberias.slug });

      await tx.insert(membresias).values({
        barberiaId: barberia.id,
        usuarioId: usuario.id,
        rol: 0,
      });

      await tx.insert(barberos).values({
        barberiaId: barberia.id,
        usuarioId: usuario.id,
        nombre: usuario.nombre,
        orden: 0,
      });

      return {
        ok: true,
        barberiaId: barberia.id,
        slug: barberia.slug,
      };
    });
  } catch (error) {
    if (isUniqueViolation(error, "barberias_slug_unique")) {
      return { ok: false, code: "SLUG_EN_USO" };
    }

    return { ok: false, code: "ERROR_INTERNO" };
  }
}
