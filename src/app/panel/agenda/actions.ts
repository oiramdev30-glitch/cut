"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  cancelarCitaPanel,
  crearBloqueo,
  crearCitaManual,
  editarNotasCita,
  eliminarBloqueo,
  marcarEstadoCita,
  reprogramarCita,
} from "@/server/actions/agenda";
import type { AgendaErrorCode } from "@/server/actions/types";
import { formatMxn } from "@/lib/format";
import { getDatabase } from "@/server/db";
import { canjearPremioLealtad } from "@/server/actions/lealtad";
import type { CitaAfectada } from "@/server/queries/agenda";
import { getSessionContext } from "@/server/session";
import { dateSchema, uuidSchema } from "@/server/validation";

const horaSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, "La hora debe tener formato HH:mm");

const crearCitaManualSchema = z.object({
  barberoId: uuidSchema,
  servicioId: uuidSchema,
  fecha: dateSchema,
  hora: horaSchema,
  nombre: z.string().trim().min(1).max(200),
  telefono: z.string().trim().min(1).max(30),
  notas: z.string().max(500).optional(),
});

const reprogramarSchema = z.object({
  barberoId: uuidSchema,
  fecha: dateSchema,
  hora: horaSchema,
});

const crearBloqueoSchema = z.object({
  barberoId: uuidSchema.nullable(),
  fechaInicio: dateSchema,
  horaInicio: z.string().optional(),
  horaFin: z.string().optional(),
  diaCompleto: z.boolean(),
  motivo: z.string().max(200).optional(),
});

const estadoSchema = z.enum(["completada", "no_asistio", "confirmada"]);

export interface AgendaFormState {
  ok: boolean;
  error?: string;
  message?: string;
  fueraDeHorario?: boolean;
  citasAfectadas?: CitaAfectada[];
}

export interface AgendaAccionState {
  ok: boolean;
  error?: string;
  message?: string;
}

function errorForCode(code: AgendaErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede cambiar la agenda.";
    case "NO_ENCONTRADO":
      return "La cita, el barbero o el bloqueo ya no existe.";
    case "DATOS_INVALIDOS":
      return "Revisa los datos.";
    case "SLOT_TOMADO":
      return "Ese horario ya está ocupado. Elige otro.";
    case "TRANSICION_INVALIDA":
      return "Ese cambio no es válido para esta cita.";
    case "LEALTAD_APAGADA":
      return "La tarjeta de lealtad está apagada.";
    case "LEALTAD_SIN_SELLOS":
      return "Tu cliente aún no tiene sellos suficientes para el premio.";
    case "LEALTAD_YA_CANJEADO":
      return "El sello de esta cita ya se canjeó en un premio; no puedes deshacer la cita.";
    case "TELEFONO_INVALIDO":
      return "Escribe un WhatsApp válido de 10 dígitos.";
    default:
      return "No pudimos completar la acción. Inténtalo de nuevo.";
  }
}

export async function crearCitaManualAction(
  input: unknown
): Promise<AgendaFormState> {
  const parsed = crearCitaManualSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Revisa los datos de la cita." };
  }

  const result = await crearCitaManual(
    {
      context: await getSessionContext(),
      ...parsed.data,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");

  return {
    ok: true,
    message: result.fueraDeHorario
      ? "Cita creada fuera del horario laboral."
      : "Cita creada.",
    fueraDeHorario: result.fueraDeHorario,
  };
}

export async function cancelarCitaAction(
  citaId: string
): Promise<AgendaAccionState> {
  if (!uuidSchema.safeParse(citaId).success) {
    return { ok: false, error: "La cita no es válida." };
  }

  const result = await cancelarCitaPanel(
    { context: await getSessionContext(), citaId },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");
  return { ok: true, message: "Cita cancelada." };
}

export async function marcarEstadoAction(
  citaId: string,
  estado: unknown
): Promise<AgendaAccionState> {
  if (!uuidSchema.safeParse(citaId).success) {
    return { ok: false, error: "La cita no es válida." };
  }

  const parsedEstado = estadoSchema.safeParse(estado);
  if (!parsedEstado.success) {
    return { ok: false, error: "El estado no es válido." };
  }

  const result = await marcarEstadoCita(
    {
      context: await getSessionContext(),
      citaId,
      estado: parsedEstado.data,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");
  return {
    ok: true,
    message: result.selloAgregado
      ? "Cita completada. Sello de lealtad agregado."
      : "Estado actualizado.",
  };
}

export async function canjearPremioAction(
  citaId: string
): Promise<AgendaAccionState> {
  if (!uuidSchema.safeParse(citaId).success) {
    return { ok: false, error: "La cita no es válida." };
  }

  const result = await canjearPremioLealtad(
    { context: await getSessionContext(), citaId },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");
  return {
    ok: true,
    message: `Premio canjeado. Nuevo total: ${formatMxn(result.totalCentavos)}.`,
  };
}

export async function editarNotasAction(
  citaId: string,
  notas: unknown
): Promise<AgendaAccionState> {
  if (!uuidSchema.safeParse(citaId).success) {
    return { ok: false, error: "La cita no es válida." };
  }

  const parsedNotas = z.string().max(500).safeParse(notas);
  if (!parsedNotas.success) {
    return { ok: false, error: "Las notas son demasiado largas." };
  }

  const result = await editarNotasCita(
    {
      context: await getSessionContext(),
      citaId,
      notas: parsedNotas.data,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");
  return { ok: true, message: "Notas guardadas." };
}

export async function reprogramarCitaAction(
  citaId: string,
  input: unknown
): Promise<AgendaAccionState> {
  if (!uuidSchema.safeParse(citaId).success) {
    return { ok: false, error: "La cita no es válida." };
  }

  const parsed = reprogramarSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Revisa la nueva fecha y hora." };
  }

  const result = await reprogramarCita(
    {
      context: await getSessionContext(),
      citaId,
      ...parsed.data,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");
  return { ok: true, message: "Cita reprogramada." };
}

export async function crearBloqueoAction(
  input: unknown
): Promise<AgendaFormState> {
  const parsed = crearBloqueoSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Revisa los datos del bloqueo." };
  }

  const result = await crearBloqueo(
    {
      context: await getSessionContext(),
      ...parsed.data,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");

  return {
    ok: true,
    message:
      result.citasAfectadas.length > 0
        ? `Bloqueo creado. Afecta ${result.citasAfectadas.length} cita(s) confirmada(s).`
        : "Bloqueo creado.",
    citasAfectadas: result.citasAfectadas,
  };
}

export async function eliminarBloqueoAction(
  bloqueoId: string
): Promise<AgendaAccionState> {
  if (!uuidSchema.safeParse(bloqueoId).success) {
    return { ok: false, error: "El bloqueo no es válido." };
  }

  const result = await eliminarBloqueo(
    { context: await getSessionContext(), bloqueoId },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForCode(result.code) };
  }

  revalidatePath("/panel/agenda");
  return { ok: true, message: "Bloqueo eliminado." };
}
