"use server";

import { cookies, headers } from "next/headers";
import { z } from "zod";

import type {
  AvailabilityActionResult,
  CreateBookingActionResult,
} from "@/lib/booking-types";
import {
  BOOKING_TOKEN_COOKIE,
  BOOKING_TOKEN_MAX_AGE_SECONDS,
  TARJETA_TOKEN_COOKIE,
} from "@/lib/booking-types";
import { isHoneypotFilled } from "@/lib/honeypot";
import { createRateLimiter } from "@/lib/rate-limit";
import { createBooking } from "@/server/actions";
import { getDatabase } from "@/server/db";
import { getAvailability } from "@/server/queries";
import { isoUtcSchema, uuidSchema } from "@/server/validation";

const availabilityLimiter = createRateLimiter({
  limit: 120,
  windowMs: 60_000,
});

const bookingLimiter = createRateLimiter({
  limit: 10,
  windowMs: 60 * 60_000,
});

const slugSchema = z
  .string()
  .min(1, "El slug es obligatorio")
  .max(100)
  .regex(/^[a-z0-9-]+$/, "El slug no es válido");

const availabilitySchema = z.object({
  slug: slugSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha no es válida"),
  servicioId: uuidSchema,
  barberoId: z.union([uuidSchema, z.literal("any")]),
});

const createBookingSchema = z.object({
  slug: slugSchema,
  servicioId: uuidSchema,
  barberoId: z.union([uuidSchema, z.literal("any")]),
  start: isoUtcSchema,
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(200),
  telefono: z.string().trim().min(1, "El teléfono es obligatorio").max(30),
  website: z.string().max(500).optional(),
});

async function getClientIp(): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for");
  const firstForwarded = forwarded?.split(",")[0]?.trim();

  return (
    firstForwarded ||
    requestHeaders.get("x-real-ip")?.trim() ||
    "ip-desconocida"
  );
}

export async function getAvailabilityAction(
  input: unknown
): Promise<AvailabilityActionResult> {
  const ip = await getClientIp();
  if (!availabilityLimiter.check(ip).allowed) {
    return { ok: false, code: "LIMITE_TASA" };
  }

  const parsed = availabilitySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  try {
    const database = getDatabase();

    if (data.barberoId === "any") {
      const slots = await getAvailability(
        {
          slug: data.slug,
          date: data.date,
          servicioId: data.servicioId,
          barberoId: "any",
        },
        database
      );

      return {
        ok: true,
        slots: slots.map((slot) => ({
          start: slot.start.toISOString(),
          barberIds: slot.barberIds,
        })),
      };
    }

    const slots = await getAvailability(
      {
        slug: data.slug,
        date: data.date,
        servicioId: data.servicioId,
        barberoId: data.barberoId,
      },
      database
    );

    return {
      ok: true,
      slots: slots.map((slot) => ({
        start: slot.toISOString(),
        barberIds: [data.barberoId],
      })),
    };
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

export async function createBookingAction(
  input: unknown
): Promise<CreateBookingActionResult> {
  const parsed = createBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const data = parsed.data;

  if (isHoneypotFilled(data.website)) {
    return {
      ok: true,
      redirectTo: `/${data.slug}/cita/confirmada`,
    };
  }

  const ip = await getClientIp();
  if (!bookingLimiter.check(ip).allowed) {
    return { ok: false, code: "LIMITE_TASA" };
  }

  const result = await createBooking(
    {
      slug: data.slug,
      servicioId: data.servicioId,
      barberoId: data.barberoId,
      start: data.start,
      nombre: data.nombre,
      telefono: data.telefono,
      origen: "web",
    },
    getDatabase()
  );

  if (!result.ok) {
    return result;
  }

  const cookieStore = await cookies();
  cookieStore.set(BOOKING_TOKEN_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: BOOKING_TOKEN_MAX_AGE_SECONDS,
  });

  if (result.tarjetaToken) {
    cookieStore.set(TARJETA_TOKEN_COOKIE, result.tarjetaToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: BOOKING_TOKEN_MAX_AGE_SECONDS,
    });
  }

  return {
    ok: true,
    redirectTo: `/${data.slug}/cita/confirmada`,
  };
}
