import { eq } from "drizzle-orm";

import { adminsPlataforma, auditoria } from "../db/schema";
import type { Database } from "./db";
import { getSessionUser } from "./session";
import type { UsuarioSesion } from "./session";

export interface AdminContext {
  usuario: UsuarioSesion;
}

export type AdminTransaction = Parameters<
  Parameters<Database["transaction"]>[0]
>[0];

export async function esAdminPlataforma(
  usuarioId: string,
  database: Database
): Promise<boolean> {
  const [row] = await database
    .select({ id: adminsPlataforma.id })
    .from(adminsPlataforma)
    .where(eq(adminsPlataforma.usuarioId, usuarioId))
    .limit(1);

  return Boolean(row);
}

export async function getAdminContext(
  database: Database
): Promise<AdminContext | null> {
  const usuario = await getSessionUser();
  if (!usuario) {
    return null;
  }

  if (!(await esAdminPlataforma(usuario.id, database))) {
    return null;
  }

  return { usuario };
}

export interface AuditoriaInput {
  adminId: string;
  accion: string;
  barberiaId?: string | null;
  detalle?: Record<string, unknown>;
}

export async function registrarAuditoria(
  tx: AdminTransaction,
  input: AuditoriaInput
): Promise<void> {
  await tx.insert(auditoria).values({
    adminId: input.adminId,
    accion: input.accion,
    barberiaId: input.barberiaId ?? null,
    detalle: input.detalle ?? {},
  });
}
