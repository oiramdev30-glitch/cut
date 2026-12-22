"use server";

import { revalidatePath } from "next/cache";

import { MAX_LOGO_BYTES } from "@/lib/image-upload";
import { logoPublicUrl } from "@/lib/logo-url";
import {
  actualizarMarca,
  quitarLogo,
  subirLogo,
} from "@/server/actions/marca";
import type { MarcaErrorCode } from "@/server/actions/types";
import { getDatabase } from "@/server/db";
import { esDueno } from "@/server/permissions";
import { getSessionContext } from "@/server/session";
import { crearStorageLogo } from "@/server/storage";

export interface MarcaFormState {
  error?: string;
  ok?: boolean;
}

export interface LogoFormState {
  error?: string;
  ok?: boolean;
  logoPath?: string | null;
  logoUrl?: string | null;
}

function errorForCode(code: MarcaErrorCode): string {
  switch (code) {
    case "NO_AUTORIZADO":
      return "Solo el dueño puede editar la marca de la barbería.";
    case "NO_ENCONTRADO":
      return "No encontramos tu barbería.";
    case "COLOR_INVALIDO":
      return "El color debe ser un hex de 6 dígitos, por ejemplo #2563eb.";
    case "CONTRASTE_BAJO":
      return "El color no tiene suficiente contraste sobre el fondo oscuro. Elige uno más claro.";
    case "INSTAGRAM_INVALIDO":
      return "Escribe un usuario de Instagram o un enlace https://instagram.com/… válido.";
    case "ARCHIVO_INVALIDO":
      return "Selecciona una imagen para tu logo.";
    case "ARCHIVO_MUY_GRANDE":
      return "El logo no puede pesar más de 2 MB.";
    case "TIPO_INVALIDO":
      return "Usa una imagen PNG, JPG o WebP. No se permite SVG.";
    case "DIMENSIONES_INVALIDAS":
      return "La imagen debe medir entre 1 y 4096 px por lado.";
    case "ALMACENAMIENTO_ERROR":
      return "No pudimos guardar el logo. Inténtalo de nuevo más tarde.";
    case "DATOS_INVALIDOS":
      return "Revisa los campos: la descripción admite máximo 280 caracteres.";
    default:
      return "No pudimos guardar los cambios. Inténtalo de nuevo.";
  }
}

function leerTexto(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  return typeof value === "string" ? value : null;
}

export async function actualizarMarcaAction(
  _previousState: MarcaFormState,
  formData: FormData
): Promise<MarcaFormState> {
  const result = await actualizarMarca(
    {
      context: await getSessionContext(),
      colorAcento: leerTexto(formData, "colorAcento"),
      descripcion: leerTexto(formData, "descripcion"),
      instagram: leerTexto(formData, "instagram"),
    },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/marca");
  revalidatePath("/panel");
  return { ok: true };
}

export async function subirLogoAction(formData: FormData): Promise<LogoFormState> {
  const context = await getSessionContext();
  if (!esDueno(context)) {
    return { error: errorForCode("NO_AUTORIZADO") };
  }

  const archivo = formData.get("logo");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { error: errorForCode("ARCHIVO_INVALIDO") };
  }

  if (archivo.size > MAX_LOGO_BYTES) {
    return { error: errorForCode("ARCHIVO_MUY_GRANDE") };
  }

  const storage = crearStorageLogo();
  if (!storage) {
    return { error: errorForCode("ALMACENAMIENTO_ERROR") };
  }

  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const result = await subirLogo(
    { context, bytes, storage },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/marca");
  revalidatePath("/panel");
  return {
    ok: true,
    logoPath: result.logoPath,
    logoUrl: logoPublicUrl(result.logoPath),
  };
}

export async function quitarLogoAction(): Promise<LogoFormState> {
  const context = await getSessionContext();
  if (!esDueno(context)) {
    return { error: errorForCode("NO_AUTORIZADO") };
  }

  const storage = crearStorageLogo();
  if (!storage) {
    return { error: errorForCode("ALMACENAMIENTO_ERROR") };
  }

  const result = await quitarLogo(
    { context, storage },
    getDatabase()
  );

  if (!result.ok) {
    return { error: errorForCode(result.code) };
  }

  revalidatePath("/panel/marca");
  revalidatePath("/panel");
  return { ok: true, logoPath: null, logoUrl: null };
}
