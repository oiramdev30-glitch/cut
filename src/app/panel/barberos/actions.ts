"use server";

import { revalidatePath } from "next/cache";

import type { FieldErrors } from "@/lib/form-errors";
import { parsePesosToCentavos } from "@/lib/money";
import {
  actualizarBarbero,
  alternarBarberoActivo,
  archivarBarbero,
  asignarServiciosBarbero,
  crearBarbero,
  restaurarBarbero,
} from "@/server/actions/barberos";
import {
  crearInvitacion,
  desligarBarbero,
  revocarInvitacion,
} from "@/server/actions/invitaciones";
import type {
  BarberoErrorCode,
  InvitacionErrorCode,
} from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionContext } from "@/server/session";

export interface BarberoFormState {
  error?: string;
  fieldErrors?: FieldErrors;
  ok?: boolean;
  horariosDesalineados?: number;
}

export interface BarberoAccionState {
  ok: boolean;
  error?: string;
}

export interface InvitacionAccionState {
  ok: boolean;
  error?: string;
  token?: string;
  expiraAt?: string;
}

function errorForInvitacion(code: InvitacionErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede invitar barberos.";
    case "NO_ENCONTRADO":
      return "El barbero o la invitación ya no existe.";
    case "DATOS_INVALIDOS":
    case "INVITACION_INVALIDA":
      return "La invitación no es válida o ya expiró.";
    case "BARBERO_YA_LIGADO":
      return "Ese barbero ya tiene un usuario vinculado.";
    case "USUARIO_YA_TIENE_BARBERIA":
      return "Ese usuario ya pertenece a una barbería.";
    case "USUARIO_NO_ENCONTRADO":
      return "No encontramos al usuario.";
    default:
      return "No pudimos completar la invitación. Inténtalo de nuevo.";
  }
}

export async function crearInvitacionAction(
  barberoId: string,
  email: string | null
): Promise<InvitacionAccionState> {
  const result = await crearInvitacion(
    {
      context: await getSessionContext(),
      barberoId,
      email: email && email.trim().length > 0 ? email.trim() : null,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { ok: false, error: errorForInvitacion(result.code) };
  }

  revalidatePath("/panel/barberos");
  return {
    ok: true,
    token: result.token,
    expiraAt: result.expiraAt,
  };
}

export async function revocarInvitacionAction(
  invitacionId: string
): Promise<InvitacionAccionState> {
  const result = await revocarInvitacion(
    {
      context: await getSessionContext(),
      invitacionId,
    },
    getDatabase()
  );

  revalidatePath("/panel/barberos");

  return result.ok
    ? { ok: true }
    : { ok: false, error: errorForInvitacion(result.code) };
}

export async function desligarBarberoAction(
  barberoId: string
): Promise<InvitacionAccionState> {
  const result = await desligarBarbero(
    {
      context: await getSessionContext(),
      barberoId,
    },
    getDatabase()
  );

  revalidatePath("/panel/barberos");

  return result.ok
    ? { ok: true }
    : { ok: false, error: errorForInvitacion(result.code) };
}

function errorForCode(
  code: BarberoErrorCode,
  count?: number
): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede administrar los barberos.";
    case "NO_ENCONTRADO":
      return "El barbero ya no existe.";
    case "TIENE_CITAS_FUTURAS":
      return `No puedes desactivarlo: tiene ${
        count ?? 0
      } cita(s) futura(s) confirmada(s). Cancélalas o reasígnalas primero.`;
    case "ULTIMO_BARBERO":
      return "Debe quedar al menos un barbero activo.";
    case "BUFFER_INVALIDO":
      return "El descanso debe ser un número entero entre 0 y 60 minutos.";
    case "PASO_INVALIDO":
      return "El paso de agenda debe ser 15 o 30 minutos.";
    case "DURACION_INVALIDA":
      return "La duración del servicio debe ser múltiplo del paso de agenda y estar entre 5 y 480 minutos.";
    case "PRECIO_INVALIDO":
      return "Escribe un precio válido, sin negativos y con máximo dos decimales.";
    case "SERVICIO_INVALIDO":
      return "Uno de los servicios seleccionados ya no está disponible.";
    case "DATOS_INVALIDOS":
      return "Revisa los datos del barbero.";
    default:
      return "No pudimos guardar los cambios. Inténtalo de nuevo.";
  }
}

function leerNumero(value: FormDataEntryValue | null, fallback = 0): number {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) {
    return fallback;
  }

  return Number(text);
}

function leerNumeroOpcional(value: FormDataEntryValue | null): number | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) {
    return null;
  }

  return Number(text);
}

export async function crearBarberoAction(
  _previousState: BarberoFormState,
  formData: FormData
): Promise<BarberoFormState> {
  const result = await crearBarbero(
    {
      context: await getSessionContext(),
      nombre: String(formData.get("nombre") ?? ""),
      orden: leerNumero(formData.get("orden")),
      bufferMin: leerNumeroOpcional(formData.get("bufferMin")),
      pasoAgendaMin: leerNumeroOpcional(formData.get("pasoAgendaMin")),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code, result.count) };
  }

  revalidatePath("/panel/barberos");
  revalidatePath("/panel");
  return { ok: true };
}

export async function actualizarBarberoAction(
  _previousState: BarberoFormState,
  formData: FormData
): Promise<BarberoFormState> {
  const result = await actualizarBarbero(
    {
      context: await getSessionContext(),
      barberoId: String(formData.get("barberoId") ?? ""),
      nombre: String(formData.get("nombre") ?? ""),
      orden: leerNumero(formData.get("orden")),
      bufferMin: leerNumeroOpcional(formData.get("bufferMin")),
      pasoAgendaMin: leerNumeroOpcional(formData.get("pasoAgendaMin")),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code, result.count) };
  }

  revalidatePath("/panel/barberos");
  revalidatePath("/panel/horarios");
  return { ok: true, horariosDesalineados: result.horariosDesalineados };
}

export async function alternarBarberoAction(
  barberoId: string
): Promise<BarberoAccionState> {
  const result = await alternarBarberoActivo(
    { context: await getSessionContext(), barberoId },
    getDatabase()
  );

  revalidatePath("/panel/barberos");
  revalidatePath("/panel");

  return result.ok
    ? { ok: true }
    : { ok: false, error: errorForCode(result.code, result.count) };
}

export async function archivarBarberoAction(
  barberoId: string
): Promise<BarberoAccionState> {
  const result = await archivarBarbero(
    { context: await getSessionContext(), barberoId },
    getDatabase()
  );

  revalidatePath("/panel/barberos");
  revalidatePath("/panel");

  return result.ok
    ? { ok: true }
    : { ok: false, error: errorForCode(result.code, result.count) };
}

export async function restaurarBarberoAction(
  barberoId: string
): Promise<BarberoAccionState> {
  const result = await restaurarBarbero(
    { context: await getSessionContext(), barberoId },
    getDatabase()
  );

  revalidatePath("/panel/barberos");
  revalidatePath("/panel");

  return result.ok
    ? { ok: true }
    : { ok: false, error: errorForCode(result.code, result.count) };
}

export async function asignarServiciosAction(
  _previousState: BarberoFormState,
  formData: FormData
): Promise<BarberoFormState> {
  const barberoId = String(formData.get("barberoId") ?? "");
  const seleccionados = formData
    .getAll("servicio")
    .map((value) => String(value));

  const servicios = [];
  const vistos = new Set<string>();

  for (const servicioId of seleccionados) {
    if (vistos.has(servicioId)) {
      continue;
    }
    vistos.add(servicioId);

    const duracionTexto = String(
      formData.get(`duracion-${servicioId}`) ?? ""
    ).trim();
    const precioTexto = String(
      formData.get(`precio-${servicioId}`) ?? ""
    ).trim();

    let duracionMinOverride: number | null = null;
    if (duracionTexto) {
      const numero = Number(duracionTexto);
      if (!Number.isFinite(numero)) {
        return { error: "Revisa las duraciones personalizadas." };
      }
      duracionMinOverride = numero;
    }

    let precioCentavosOverride: number | null = null;
    if (precioTexto) {
      const centavos = parsePesosToCentavos(precioTexto);
      if (centavos === null) {
        return { error: "Revisa los precios personalizados." };
      }
      precioCentavosOverride = centavos;
    }

    servicios.push({
      servicioId,
      duracionMinOverride,
      precioCentavosOverride,
    });
  }

  const result = await asignarServiciosBarbero(
    {
      context: await getSessionContext(),
      barberoId,
      servicios,
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/barberos");
  revalidatePath("/panel");
  return { ok: true };
}
