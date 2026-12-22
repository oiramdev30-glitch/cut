import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { avisos, barberias } from "../../db/schema";
import { rangoAvisoLocal } from "../../lib/avisos";
import type { Database } from "../db";
import { puede } from "../permissions";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import { dateSchema, uuidSchema } from "../validation";
import type {
  AvisoActionResult,
  AvisoMutationResult,
} from "./types";

const avisoFieldsSchema = z.object({
  texto: z.string().trim().min(1).max(200),
  tipo: z.enum(["info", "importante"]),
  inicioFecha: dateSchema.nullable(),
  finFecha: dateSchema.nullable(),
});

const avisoIdSchema = z.object({
  avisoId: uuidSchema,
});

function normalizarFecha(
  value: string | null | undefined
): string | null {
  const texto = value?.trim() ?? "";
  return texto ? texto : null;
}

async function getTimezoneBarberia(
  barberiaId: string,
  database: Database
): Promise<string | null> {
  const [row] = await database
    .select({ timezone: barberias.timezone })
    .from(barberias)
    .where(tenantFilter(barberiaId, barberias.id, eq(barberias.id, barberiaId)))
    .limit(1);

  return row?.timezone ?? null;
}

export interface CrearAvisoInput {
  context: SessionContext | null;
  texto: string;
  tipo: "info" | "importante";
  inicioFecha?: string | null;
  finFecha?: string | null;
}

export async function crearAviso(
  input: CrearAvisoInput,
  database: Database
): Promise<AvisoMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "avisos.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;
  const parsed = avisoFieldsSchema.safeParse({
    texto: input.texto,
    tipo: input.tipo,
    inicioFecha: normalizarFecha(input.inicioFecha),
    finFecha: normalizarFecha(input.finFecha),
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const timezone = await getTimezoneBarberia(barberiaId, database);
  if (!timezone) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const rango = rangoAvisoLocal({
    inicioFecha: parsed.data.inicioFecha,
    finFecha: parsed.data.finFecha,
    timezone,
  });
  if (!rango.ok) {
    return { ok: false, code: rango.code };
  }

  const [created] = await database
    .insert(avisos)
    .values({
      barberiaId,
      texto: parsed.data.texto,
      tipo: parsed.data.tipo,
      inicioAt: rango.inicioAt,
      finAt: rango.finAt,
    })
    .returning({ id: avisos.id });

  return { ok: true, avisoId: created.id };
}

export interface ActualizarAvisoInput extends CrearAvisoInput {
  avisoId: string;
}

export async function actualizarAviso(
  input: ActualizarAvisoInput,
  database: Database
): Promise<AvisoMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "avisos.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const idParsed = avisoIdSchema.safeParse({ avisoId: input.avisoId });
  if (!idParsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const parsed = avisoFieldsSchema.safeParse({
    texto: input.texto,
    tipo: input.tipo,
    inicioFecha: normalizarFecha(input.inicioFecha),
    finFecha: normalizarFecha(input.finFecha),
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const barberiaId = context.membresia.barberiaId;
  const timezone = await getTimezoneBarberia(barberiaId, database);
  if (!timezone) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const rango = rangoAvisoLocal({
    inicioFecha: parsed.data.inicioFecha,
    finFecha: parsed.data.finFecha,
    timezone,
  });
  if (!rango.ok) {
    return { ok: false, code: rango.code };
  }

  const [updated] = await database
    .update(avisos)
    .set({
      texto: parsed.data.texto,
      tipo: parsed.data.tipo,
      inicioAt: rango.inicioAt,
      finAt: rango.finAt,
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        barberiaId,
        avisos.barberiaId,
        eq(avisos.id, idParsed.data.avisoId)
      )
    )
    .returning({ id: avisos.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, avisoId: updated.id };
}

export interface AvisoIdInput {
  context: SessionContext | null;
  avisoId: string;
}

export async function alternarAvisoActivo(
  input: AvisoIdInput,
  database: Database
): Promise<AvisoActionResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "avisos.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const parsed = avisoIdSchema.safeParse({ avisoId: input.avisoId });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const barberiaId = context.membresia.barberiaId;
  const [updated] = await database
    .update(avisos)
    .set({
      activo: sql`NOT ${avisos.activo}`,
      updatedAt: new Date().toISOString(),
    })
    .where(
      tenantFilter(
        barberiaId,
        avisos.barberiaId,
        eq(avisos.id, parsed.data.avisoId)
      )
    )
    .returning({ id: avisos.id, activo: avisos.activo });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return {
    ok: true,
    avisoId: updated.id,
    activo: updated.activo,
  };
}

export async function eliminarAviso(
  input: AvisoIdInput,
  database: Database
): Promise<AvisoMutationResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "avisos.gestionar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const parsed = avisoIdSchema.safeParse({ avisoId: input.avisoId });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const barberiaId = context.membresia.barberiaId;
  const [deleted] = await database
    .delete(avisos)
    .where(
      tenantFilter(
        barberiaId,
        avisos.barberiaId,
        eq(avisos.id, parsed.data.avisoId)
      )
    )
    .returning({ id: avisos.id });

  if (!deleted) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, avisoId: deleted.id };
}
