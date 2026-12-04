"use server";

import { z } from "zod";

import { cancelBookingByToken } from "@/server/actions";
import type { CancelBookingResult } from "@/server/actions/types";
import { getDatabase } from "@/server/db";

const cancelSchema = z.object({
  token: z.string().min(1).max(200),
});

export async function cancelBookingAction(
  input: unknown
): Promise<CancelBookingResult> {
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  try {
    return await cancelBookingByToken(
      { token: parsed.data.token },
      getDatabase()
    );
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}
