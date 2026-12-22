"use server";

import { revalidatePath } from "next/cache";

import {
  activarLealtadConfig,
  guardarLealtadConfig,
} from "@/server/actions/lealtad";
import type { LealtadErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { getSessionContext } from "@/server/session";

export interface PromocionFormState {
  ok?: boolean;
  error?: string;
}

function errorForCode(code: LealtadErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede configurar la tarjeta de lealtad.";
    case "NO_ENCONTRADO":
      return "No encontramos tu barbería.";
    case "DATOS_INVALIDOS":
      return "Revisa la configuración: hay un valor fuera de lo permitido.";
    case "LEALTAD_APAGADA":
      return "La tarjeta de lealtad está apagada.";
    default:
      return "No pudimos guardar la configuración. Inténtalo de nuevo.";
  }
}

function leerTextoOpcional(value: FormDataEntryValue | null): string | null {
  const texto = typeof value === "string" ? value.trim() : "";
  return texto === "" ? null : texto;
}

function leerNumeroOpcional(value: FormDataEntryValue | null): number | null {
  const texto = typeof value === "string" ? value.trim() : "";
  if (texto === "") {
    return null;
  }
  return Number(texto);
}

export async function activarLealtadAction(): Promise<PromocionFormState> {
  const result = await activarLealtadConfig(
    { context: await getSessionContext() },
    getDatabase(),
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/promociones");
  revalidatePath("/panel");
  return { ok: true };
}

export async function guardarLealtadAction(
  _previousState: PromocionFormState,
  formData: FormData,
): Promise<PromocionFormState> {
  const premioTipoTexto = String(formData.get("premioTipo") ?? "");
  const serviciosCuentanTexto = String(formData.get("serviciosCuentan") ?? "");
  const meta = leerNumeroOpcional(formData.get("metaCortes"));

  const result = await guardarLealtadConfig(
    {
      context: await getSessionContext(),
      activa: String(formData.get("activa") ?? "") === "true",
      metaCortes: meta ?? Number.NaN,
      premioTipo:
        premioTipoTexto === "servicio_gratis"
          ? "servicio_gratis"
          : "descuento_porcentaje",
      premioServicioId: leerTextoOpcional(formData.get("premioServicioId")),
      premioPorcentaje: leerNumeroOpcional(formData.get("premioPorcentaje")),
      premioTexto: leerTextoOpcional(formData.get("premioTexto")),
      serviciosCuentan:
        serviciosCuentanTexto === "seleccionados"
          ? "seleccionados"
          : "todos",
      serviciosIds: formData
        .getAll("servicioLealtad")
        .filter((valor): valor is string => typeof valor === "string"),
      colorTarjeta: String(formData.get("colorTarjeta") ?? ""),
      iconoSello: String(formData.get("iconoSello") ?? ""),
    },
    getDatabase(),
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/promociones");
  revalidatePath("/panel");
  return { ok: true };
}
