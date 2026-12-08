import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { getAdminContext } from "@/server/admin";
import type { Database } from "@/server/db";
import { getDatabase } from "@/server/db";
import { getMembresia, getSessionUser } from "@/server/session";
import type { UsuarioSesion } from "@/server/session";

export interface AdminData {
  usuario: UsuarioSesion;
  database: Database;
  tienePanel: boolean;
}

/**
 * El administrador de plataforma se valida contra `admins_plataforma` en el
 * servidor. Sin sesión o sin ese registro no se revela la existencia de /admin.
 */
export const requireAdmin = cache(async (): Promise<AdminData> => {
  await connection();

  const usuario = await getSessionUser();

  if (!usuario) {
    notFound();
  }

  const database = getDatabase();
  const admin = await getAdminContext(database);

  if (!admin) {
    notFound();
  }

  const membresia = await getMembresia(admin.usuario.id, database);

  return {
    usuario: admin.usuario,
    database,
    tienePanel: membresia !== null,
  };
});
