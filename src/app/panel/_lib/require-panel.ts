import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { esAdminPlataforma } from "@/server/admin";
import { getDatabase } from "@/server/db";
import { getPanelBarberia } from "@/server/panel";
import { esDueno } from "@/server/permissions";
import {
  getSessionContext,
  getSessionUser,
  type SessionContext,
} from "@/server/session";

import type { Barberia } from "@/server/queries/barberias";
import type { Database } from "@/server/db";
import type { UsuarioSesion } from "@/server/session";

export interface PanelData {
  context: SessionContext;
  usuario: UsuarioSesion;
  barberia: Barberia;
  database: Database;
}

/**
 * Comprueba solo que haya sesión. La usa el guard del layout para que el
 * cascarón sea estático y la lectura de sesión ocurra dentro de `<Suspense>`.
 */
export const requirePanelSession = cache(async (): Promise<UsuarioSesion> => {
  await connection();

  const usuario = await getSessionUser();
  if (!usuario) {
    redirect("/login?next=/panel");
  }

  return usuario;
});

/**
 * Resuelve sesión, membresía, rol y barbería en el servidor. Se cachea por
 * petición para que el layout y las páginas no dupliquen la lectura de sesión.
 */
export const requirePanel = cache(async (): Promise<PanelData> => {
  await connection();

  const database = getDatabase();
  const context = await getSessionContext();

  if (!context) {
    const usuario = await requirePanelSession();

    if (await esAdminPlataforma(usuario.id, database)) {
      redirect("/admin");
    }

    redirect("/panel");
  }

  const barberia = await getPanelBarberia(context, database);
  if (!barberia) {
    redirect("/panel");
  }

  return {
    context,
    usuario: context.usuario,
    barberia,
    database,
  };
});

export async function requireDuenoPanel(): Promise<PanelData> {
  const data = await requirePanel();

  if (!esDueno(data.context)) {
    redirect("/panel");
  }

  return data;
}
