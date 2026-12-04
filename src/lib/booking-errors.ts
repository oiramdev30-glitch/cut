import type { CancelErrorCode } from "@/server/actions/types";

import type { BookingActionErrorCode } from "./booking-types";

const bookingMessages: Record<BookingActionErrorCode, string> = {
  DATOS_INVALIDOS: "Revisa los datos e inténtalo de nuevo.",
  BARBERIA_NO_ENCONTRADA: "La barbería ya no está disponible.",
  SERVICIO_NO_ENCONTRADO: "Ese servicio ya no está disponible.",
  BARBERO_NO_ENCONTRADO: "Ese barbero ya no está disponible.",
  TELEFONO_INVALIDO: "Escribe un WhatsApp válido de 10 dígitos.",
  SLOT_NO_DISPONIBLE: "Ese horario ya no está disponible. Elige otro.",
  SLOT_TOMADO: "Ese horario acaba de ser reservado, elige otro.",
  LIMITE_CITAS:
    "Ya tienes 3 citas próximas con esta barbería. Cancela una para reservar otra.",
  LIMITE_TASA: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  ERROR_INTERNO: "Ocurrió un error. Inténtalo de nuevo.",
};

export function bookingErrorMessage(code: BookingActionErrorCode): string {
  return bookingMessages[code];
}

const cancelMessages: Record<CancelErrorCode, string> = {
  DATOS_INVALIDOS: "No pudimos encontrar esta cita.",
  TOKEN_INVALIDO: "No pudimos encontrar esta cita.",
  CITA_NO_ENCONTRADA: "No pudimos encontrar esta cita.",
  YA_CANCELADA: "Esta cita ya fue cancelada.",
  YA_COMPLETADA: "Esta cita ya fue completada y no se puede cancelar.",
  NO_CANCELABLE: "Esta cita ya no se puede cancelar.",
  FUERA_DE_PLAZO:
    "Ya pasó el plazo para cancelar. Contacta a la barbería por WhatsApp.",
  ERROR_INTERNO: "Ocurrió un error. Inténtalo de nuevo.",
};

export function cancelErrorMessage(code: CancelErrorCode): string {
  return cancelMessages[code];
}

export const GENERIC_CANCEL_MESSAGE =
  "No pudimos encontrar esta cita. Revisa el enlace o contacta a la barbería.";
