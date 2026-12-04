export type BookingErrorCode =
  | "DATOS_INVALIDOS"
  | "BARBERIA_NO_ENCONTRADA"
  | "SERVICIO_NO_ENCONTRADO"
  | "BARBERO_NO_ENCONTRADO"
  | "TELEFONO_INVALIDO"
  | "SLOT_NO_DISPONIBLE"
  | "SLOT_TOMADO"
  | "LIMITE_CITAS"
  | "ERROR_INTERNO";

export type CancelErrorCode =
  | "DATOS_INVALIDOS"
  | "TOKEN_INVALIDO"
  | "CITA_NO_ENCONTRADA"
  | "YA_CANCELADA"
  | "YA_COMPLETADA"
  | "NO_CANCELABLE"
  | "FUERA_DE_PLAZO"
  | "ERROR_INTERNO";

export type CreateBookingResult =
  | {
      ok: true;
      citaId: string;
      token: string;
      inicio: string;
      fin: string;
      totalCentavos: number;
      barberoId: string;
    }
  | { ok: false; code: BookingErrorCode };

export type CancelBookingResult =
  | { ok: true; citaId: string }
  | { ok: false; code: CancelErrorCode };

export type CreateBarberiaErrorCode =
  | "DATOS_INVALIDOS"
  | "TELEFONO_INVALIDO"
  | "SLUG_RESERVADO"
  | "SLUG_EN_USO"
  | "YA_TIENE_BARBERIA"
  | "USUARIO_NO_ENCONTRADO"
  | "ERROR_INTERNO";

export type CreateBarberiaResult =
  | { ok: true; barberiaId: string; slug: string }
  | { ok: false; code: CreateBarberiaErrorCode };
