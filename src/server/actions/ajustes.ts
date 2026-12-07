import { eq } from "drizzle-orm";
import { z } from "zod";

import { barberias } from "../../db/schema";
import { normalizeMxPhone } from "../../lib/phone";
import type { Database } from "../db";
import { puede } from "../permissions";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import type { AjustesResult } from "./types";

const ajustesSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  telefono: z.string().trim().min(1).max(30),
  direccion: z.string().trim().max(200).nullable(),
  pasoAgendaMin: z.union([z.literal(15), z.literal(30)]),
  antelacionMinMin: z.number().int().min(0).max(1440),
  anticipacionMaxDias: z.number().int().min(1).max(90),
  bufferMin: z.number().int().min(0).max(60),
  horasLimiteCancelacion: z.number().int().min(0).max(72),
});

export interface ActualizarAjustesInput {
  context: SessionContext | null;
  nombre: string;
  telefono: string;
  direccion?: string | null;
  pasoAgendaMin: number;
  antelacionMinMin: number;
  anticipacionMaxDias: number;
  bufferMin: number;
  horasLimiteCancelacion: number;
}

export async function actualizarAjustes(
  input: ActualizarAjustesInput,
  database: Database
): Promise<AjustesResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "ajustes.editar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  const parsed = ajustesSchema.safeParse({
    nombre: input.nombre,
    telefono: input.telefono,
    direccion: input.direccion?.trim() ? input.direccion.trim() : null,
    pasoAgendaMin: input.pasoAgendaMin,
    antelacionMinMin: input.antelacionMinMin,
    anticipacionMaxDias: input.anticipacionMaxDias,
    bufferMin: input.bufferMin,
    horasLimiteCancelacion: input.horasLimiteCancelacion,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const telefono = normalizeMxPhone(parsed.data.telefono);
  if (!telefono) {
    return { ok: false, code: "TELEFONO_INVALIDO" };
  }

  const [updated] = await database
    .update(barberias)
    .set({
      nombre: parsed.data.nombre,
      telefonoWhatsapp: telefono,
      direccion: parsed.data.direccion,
      pasoAgendaMin: parsed.data.pasoAgendaMin,
      antelacionMinMin: parsed.data.antelacionMinMin,
      anticipacionMaxDias: parsed.data.anticipacionMaxDias,
      bufferMin: parsed.data.bufferMin,
      horasLimiteCancelacion: parsed.data.horasLimiteCancelacion,
      updatedAt: new Date().toISOString(),
    })
    .where(tenantFilter(barberiaId, barberias.id, eq(barberias.id, barberiaId)))
    .returning({ id: barberias.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true };
}
