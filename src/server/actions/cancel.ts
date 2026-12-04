import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { citas } from "../../db/schema";
import { now as currentTime } from "../../lib/time";
import type { Database } from "../db";
import { getBarberiaById } from "../queries/barberias";
import { tenantFilter } from "../tenant";
import { hashToken } from "../tokens";
import { uuidSchema } from "../validation";
import type { CancelBookingResult, CancelErrorCode } from "./types";

const cancelByTokenSchema = z.object({
  token: z.string().min(1, "El token es obligatorio"),
  now: z.date().optional(),
});

const cancelByBusinessSchema = z.object({
  barberiaId: uuidSchema,
  citaId: uuidSchema,
  now: z.date().optional(),
});

export interface CancelBookingByTokenInput {
  token: string;
  now?: Date;
}

export interface CancelBookingByBusinessInput {
  barberiaId: string;
  citaId: string;
  now?: Date;
}

function statusError(estado: string | null): CancelErrorCode | null {
  if (estado === "cancelada_cliente" || estado === "cancelada_negocio") {
    return "YA_CANCELADA";
  }
  if (estado === "completada") {
    return "YA_COMPLETADA";
  }
  if (estado !== "confirmada") {
    return "NO_CANCELABLE";
  }
  return null;
}

export async function cancelBookingByToken(
  input: CancelBookingByTokenInput,
  database: Database
): Promise<CancelBookingResult> {
  const parsed = cancelByTokenSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const now = parsed.data.now ?? currentTime();
  const tokenHash = hashToken(parsed.data.token);

  const [cita] = await database
    .select()
    .from(citas)
    .where(eq(citas.tokenHash, tokenHash))
    .limit(1);

  if (!cita) {
    return { ok: false, code: "TOKEN_INVALIDO" };
  }

  const existingStatusError = statusError(cita.estado);
  if (existingStatusError) {
    return { ok: false, code: existingStatusError };
  }

  const barberia = await getBarberiaById(cita.barberiaId, database);
  if (!barberia) {
    return { ok: false, code: "CITA_NO_ENCONTRADA" };
  }

  const limitMs = barberia.horasLimiteCancelacion * 60 * 60 * 1000;
  if (new Date(cita.inicio).getTime() - now.getTime() < limitMs) {
    return { ok: false, code: "FUERA_DE_PLAZO" };
  }

  const [updated] = await database
    .update(citas)
    .set({
      estado: "cancelada_cliente",
      canceladaAt: now.toISOString(),
    })
    .where(
      tenantFilter(
        cita.barberiaId,
        citas.barberiaId,
        and(
          eq(citas.id, cita.id),
          eq(citas.tokenHash, tokenHash),
          eq(citas.estado, "confirmada")
        )
      )
    )
    .returning({ id: citas.id });

  if (!updated) {
    return { ok: false, code: "ERROR_INTERNO" };
  }

  return { ok: true, citaId: updated.id };
}

export async function cancelBookingByBusiness(
  input: CancelBookingByBusinessInput,
  database: Database
): Promise<CancelBookingResult> {
  const parsed = cancelByBusinessSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const { barberiaId, citaId } = parsed.data;
  const now = parsed.data.now ?? currentTime();

  const [cita] = await database
    .select()
    .from(citas)
    .where(
      tenantFilter(barberiaId, citas.barberiaId, eq(citas.id, citaId))
    )
    .limit(1);

  if (!cita) {
    return { ok: false, code: "CITA_NO_ENCONTRADA" };
  }

  const existingStatusError = statusError(cita.estado);
  if (existingStatusError) {
    return { ok: false, code: existingStatusError };
  }

  const [updated] = await database
    .update(citas)
    .set({
      estado: "cancelada_negocio",
      canceladaAt: now.toISOString(),
    })
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        and(eq(citas.id, citaId), eq(citas.estado, "confirmada"))
      )
    )
    .returning({ id: citas.id });

  if (!updated) {
    return { ok: false, code: "ERROR_INTERNO" };
  }

  return { ok: true, citaId: updated.id };
}
