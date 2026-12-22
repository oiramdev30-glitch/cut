import type { BookingErrorCode } from "@/server/actions/types";

export type BookingActionErrorCode = BookingErrorCode | "LIMITE_TASA";

export interface AvailabilitySlot {
  start: string;
  barberIds: string[];
}

export type AvailabilityActionResult =
  | { ok: true; slots: AvailabilitySlot[] }
  | { ok: false; code: BookingActionErrorCode };

export type CreateBookingActionResult =
  | { ok: true; redirectTo: string }
  | { ok: false; code: BookingActionErrorCode };

export const BOOKING_TOKEN_COOKIE = "cut_booking_token";
export const BOOKING_TOKEN_MAX_AGE_SECONDS = 10 * 60;

export const TARJETA_TOKEN_COOKIE = "cut_tarjeta_token";
