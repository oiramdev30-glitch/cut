import { eq } from "drizzle-orm";
import { z } from "zod";

import { barberias } from "../../db/schema";
import { validarLogo } from "../../lib/image-upload";
import { esRutaLogoDeBarberia } from "../../lib/logo-url";
import {
  normalizarInstagram,
  validarColorAcento,
} from "../../lib/marca";
import type { Database } from "../db";
import { puede } from "../permissions";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import type { LogoResult, MarcaResult } from "./types";

export interface StorageLogo {
  upload(
    path: string,
    bytes: Uint8Array,
    contentType: string
  ): Promise<{ ok: boolean }>;
  remove(path: string): Promise<{ ok: boolean }>;
}

const marcaSchema = z.object({
  colorAcento: z.string().nullable().optional(),
  descripcion: z.string().nullable().optional(),
  instagram: z.string().nullable().optional(),
});

export interface ActualizarMarcaInput {
  context: SessionContext | null;
  colorAcento?: string | null;
  descripcion?: string | null;
  instagram?: string | null;
}

export async function actualizarMarca(
  input: ActualizarMarcaInput,
  database: Database
): Promise<MarcaResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "marca.editar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  const parsed = marcaSchema.safeParse({
    colorAcento: input.colorAcento,
    descripcion: input.descripcion,
    instagram: input.instagram,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const color = validarColorAcento(parsed.data.colorAcento);
  if (!color.ok) {
    return { ok: false, code: color.code };
  }

  const descripcionTexto = parsed.data.descripcion?.trim() ?? "";
  if (descripcionTexto.length > 280) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }
  const descripcion = descripcionTexto ? descripcionTexto : null;

  const instagram = normalizarInstagram(parsed.data.instagram);
  if (!instagram.ok) {
    return { ok: false, code: instagram.code };
  }

  const [updated] = await database
    .update(barberias)
    .set({
      colorAcento: color.color,
      descripcion,
      instagram: instagram.href,
      updatedAt: new Date().toISOString(),
    })
    .where(tenantFilter(barberiaId, barberias.id, eq(barberias.id, barberiaId)))
    .returning({ id: barberias.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true };
}

export interface SubirLogoInput {
  context: SessionContext | null;
  bytes: Uint8Array;
  storage: StorageLogo;
}

export async function subirLogo(
  input: SubirLogoInput,
  database: Database
): Promise<LogoResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "marca.editar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;
  const validado = validarLogo(input.bytes);
  if (!validado.ok) {
    return { ok: false, code: validado.code };
  }

  const [barberia] = await database
    .select({ id: barberias.id, logoPath: barberias.logoPath })
    .from(barberias)
    .where(tenantFilter(barberiaId, barberias.id, eq(barberias.id, barberiaId)))
    .limit(1);

  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const logoPath = `${barberiaId}/${crypto.randomUUID()}.${validado.extension}`;
  const subida = await input.storage.upload(
    logoPath,
    input.bytes,
    validado.mime
  );
  if (!subida.ok) {
    return { ok: false, code: "ALMACENAMIENTO_ERROR" };
  }

  const [updated] = await database
    .update(barberias)
    .set({
      logoPath,
      updatedAt: new Date().toISOString(),
    })
    .where(tenantFilter(barberiaId, barberias.id, eq(barberias.id, barberiaId)))
    .returning({ id: barberias.id });

  if (!updated) {
    await input.storage.remove(logoPath);
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  const anterior = barberia.logoPath;
  if (
    anterior &&
    anterior !== logoPath &&
    esRutaLogoDeBarberia(anterior, barberiaId)
  ) {
    const borrado = await input.storage.remove(anterior);
    if (!borrado.ok) {
      return { ok: false, code: "ALMACENAMIENTO_ERROR" };
    }
  }

  return { ok: true, logoPath };
}

export interface QuitarLogoInput {
  context: SessionContext | null;
  storage: StorageLogo;
}

export async function quitarLogo(
  input: QuitarLogoInput,
  database: Database
): Promise<LogoResult> {
  const context = input.context;
  if (
    !context ||
    !puede(context, "marca.editar", {
      barberiaId: context.membresia.barberiaId,
    })
  ) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;
  const [barberia] = await database
    .select({ id: barberias.id, logoPath: barberias.logoPath })
    .from(barberias)
    .where(tenantFilter(barberiaId, barberias.id, eq(barberias.id, barberiaId)))
    .limit(1);

  if (!barberia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (barberia.logoPath) {
    if (!esRutaLogoDeBarberia(barberia.logoPath, barberiaId)) {
      return { ok: false, code: "NO_ENCONTRADO" };
    }

    const borrado = await input.storage.remove(barberia.logoPath);
    if (!borrado.ok) {
      return { ok: false, code: "ALMACENAMIENTO_ERROR" };
    }
  }

  const [updated] = await database
    .update(barberias)
    .set({
      logoPath: null,
      updatedAt: new Date().toISOString(),
    })
    .where(tenantFilter(barberiaId, barberias.id, eq(barberias.id, barberiaId)))
    .returning({ id: barberias.id });

  if (!updated) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  return { ok: true, logoPath: null };
}
