import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { getAdminContext } from "@/server/admin";
import type { Database } from "@/server/db";
import { getDatabase } from "@/server/db";
import { getSessionUser } from "@/server/session";
import type { UsuarioSesion } from "@/server/session";

export interface AdminData {
  usuario: UsuarioSesion;
  database: Database;
}

/**
 * El administrador de plataforma se valida contra `admins_plataforma` en el
 * servidor. Un usuario autenticado sin ese registro no puede entrar a /admin.
 */
export async function requireAdmin(): Promise<AdminData> {
  await connection();

  const usuario = await getSessionUser();

  if (!usuario) {
    redirect("/login?next=/admin");
  }

  const database = getDatabase();
  const admin = await getAdminContext(database);

  if (!admin) {
    notFound();
  }

  return { usuario: admin.usuario, database };
}
