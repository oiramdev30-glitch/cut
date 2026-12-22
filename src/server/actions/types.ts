import type { CitaAfectada } from "../queries/agenda";
import type { PagoEstado, PlanSuscripcion } from "../queries/admin";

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
      tarjetaToken: string | null;
    }
  | { ok: false; code: BookingErrorCode };

export type CancelBookingResult =
  | { ok: true; citaId: string }
  | { ok: false; code: CancelErrorCode };

export type PanelErrorCode =
  | "NO_AUTORIZADO"
  | "NO_ENCONTRADO"
  | "DATOS_INVALIDOS"
  | "ERROR_INTERNO";

export type ServicioErrorCode =
  | PanelErrorCode
  | "DURACION_INVALIDA"
  | "PRECIO_INVALIDO";

export type ServicioMutationResult =
  | { ok: true; servicioId: string }
  | { ok: false; code: ServicioErrorCode };

export type BarberoErrorCode =
  | PanelErrorCode
  | "TIENE_CITAS_FUTURAS"
  | "ULTIMO_BARBERO"
  | "BUFFER_INVALIDO"
  | "PASO_INVALIDO"
  | "DURACION_INVALIDA"
  | "PRECIO_INVALIDO"
  | "SERVICIO_INVALIDO";

export type BarberoMutationResult =
  | { ok: true; barberoId: string; horariosDesalineados?: number }
  | { ok: false; code: BarberoErrorCode; count?: number };

export type AsignarServiciosResult =
  | { ok: true }
  | { ok: false; code: BarberoErrorCode };

export type HorarioErrorCode =
  | PanelErrorCode
  | "HORA_INVALIDA"
  | "INTERVALO_INVALIDO"
  | "TRASLAPE"
  | "NO_ALINEADO"
  | "DIA_INVALIDO";

export type HorarioResult =
  | { ok: true; citasFueraDeHorario: number }
  | { ok: false; code: HorarioErrorCode };

export type AjustesErrorCode = PanelErrorCode | "TELEFONO_INVALIDO";

export type AjustesResult =
  | { ok: true }
  | { ok: false; code: AjustesErrorCode };

export type AgendaErrorCode =
  | PanelErrorCode
  | "SLOT_TOMADO"
  | "TRANSICION_INVALIDA"
  | "TELEFONO_INVALIDO"
  | "FUERA_DE_HORARIO"
  | "LEALTAD_APAGADA"
  | "LEALTAD_SIN_SELLOS"
  | "LEALTAD_YA_CANJEADO";

export type CrearCitaManualResult =
  | {
      ok: true;
      citaId: string;
      inicio: string;
      fin: string;
      totalCentavos: number;
      barberoId: string;
      fueraDeHorario: boolean;
    }
  | { ok: false; code: AgendaErrorCode };

export type AgendaActionResult =
  | { ok: true; citaId?: string; bloqueoId?: string; selloAgregado?: boolean }
  | { ok: false; code: AgendaErrorCode };

export type CrearBloqueoResult =
  | { ok: true; bloqueoId: string; citasAfectadas: CitaAfectada[] }
  | { ok: false; code: AgendaErrorCode };

export type InvitacionErrorCode =
  | PanelErrorCode
  | "INVITACION_INVALIDA"
  | "BARBERO_YA_LIGADO"
  | "USUARIO_YA_TIENE_BARBERIA"
  | "USUARIO_NO_ENCONTRADO";

export type CrearInvitacionResult =
  | {
      ok: true;
      invitacionId: string;
      token: string;
      expiraAt: string;
    }
  | { ok: false; code: InvitacionErrorCode };

export type AceptarInvitacionResult =
  | { ok: true; barberiaId: string; barberoId: string }
  | { ok: false; code: InvitacionErrorCode };

export type DesligarBarberoResult =
  | { ok: true; barberoId: string }
  | { ok: false; code: InvitacionErrorCode };

export type AdminErrorCode =
  | "NO_AUTORIZADO"
  | "DATOS_INVALIDOS"
  | "SLUG_RESERVADO"
  | "SLUG_EN_USO"
  | "TELEFONO_INVALIDO"
  | "NO_ENCONTRADO"
  | "SIN_BARBERO_INICIAL"
  | "BARBERO_YA_LIGADO"
  | "ERROR_INTERNO";

export type CrearBarberiaAdminResult =
  | {
      ok: true;
      barberiaId: string;
      slug: string;
      token: string;
      expiraAt: string;
    }
  | { ok: false; code: AdminErrorCode };

export type InvitacionDuenoResult =
  | { ok: true; token: string; expiraAt: string }
  | { ok: false; code: AdminErrorCode };

export type RevocarInvitacionDuenoResult =
  | { ok: true; revocadas: number }
  | { ok: false; code: AdminErrorCode };

export type CambiarEstadoBarberiaResult =
  | { ok: true; activa: boolean }
  | { ok: false; code: AdminErrorCode };

export type CambiarPlanAdminResult =
  | { ok: true; plan: PlanSuscripcion }
  | { ok: false; code: AdminErrorCode };

export type RegistrarPagoAdminResult =
  | {
      ok: true;
      pagoEstado: PagoEstado;
      montoCentavos: number | null;
      venceAt: string | null;
    }
  | { ok: false; code: AdminErrorCode };

export type NotaAdminResult =
  | { ok: true; notaId: string }
  | { ok: false; code: AdminErrorCode };

export type BorrarNotaAdminResult =
  | { ok: true; notaId: string }
  | { ok: false; code: AdminErrorCode };

export type PerfilBarberoResult =
  | { ok: true; barberoId: string; horariosDesalineados: number }
  | { ok: false; code: BarberoErrorCode };

export type MarcaErrorCode =
  | PanelErrorCode
  | "COLOR_INVALIDO"
  | "CONTRASTE_BAJO"
  | "INSTAGRAM_INVALIDO"
  | "ARCHIVO_INVALIDO"
  | "ARCHIVO_MUY_GRANDE"
  | "TIPO_INVALIDO"
  | "DIMENSIONES_INVALIDAS"
  | "ALMACENAMIENTO_ERROR";

export type MarcaResult =
  | { ok: true }
  | { ok: false; code: MarcaErrorCode };

export type LogoResult =
  | { ok: true; logoPath: string | null }
  | { ok: false; code: MarcaErrorCode };

export type AvisoErrorCode =
  | PanelErrorCode
  | "FECHAS_INVALIDAS";

export type AvisoMutationResult =
  | { ok: true; avisoId: string }
  | { ok: false; code: AvisoErrorCode };

export type AvisoActionResult =
  | { ok: true; avisoId: string; activo?: boolean }
  | { ok: false; code: AvisoErrorCode };

export type LealtadErrorCode =
  | PanelErrorCode
  | "LEALTAD_APAGADA"
  | "LEALTAD_SIN_SELLOS"
  | "LEALTAD_YA_CANJEADO"
  | "TRANSICION_INVALIDA";

export type GuardarLealtadResult =
  | { ok: true; activa: boolean }
  | { ok: false; code: LealtadErrorCode };

export type CanjearLealtadResult =
  | {
      ok: true;
      canjeId: string;
      totalCentavos: number;
      totalAntesCentavos: number;
    }
  | { ok: false; code: LealtadErrorCode };
