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

export interface PanelShellData {
  usuario: UsuarioSesion;
  context: SessionContext | null;
  barberia: Barberia | null;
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
 * Datos del cascarón: sesión, membresía y barbería. No redirige cuando falta
 * membresía o barbería para que `/panel` pueda mostrar la pantalla neutral.
 */
export const requirePanelShell = cache(async (): Promise<PanelShellData> => {
  const usuario = await requirePanelSession();
  const database = getDatabase();
  const context = await getSessionContext();

  if (!context) {
    return { usuario, context: null, barberia: null, database };
  }

  const barberia = await getPanelBarberia(context, database);

  return { usuario, context, barberia, database };
});

/**
 * Resuelve sesión, membresía, rol y barbería en el servidor. Se cachea por
 * petición para que el layout y las páginas no dupliquen la lectura de sesión.
 */
export const requirePanel = cache(async (): Promise<PanelData> => {
  const data = await requirePanelShell();

  if (!data.context) {
    if (await esAdminPlataforma(data.usuario.id, data.database)) {
      redirect("/admin");
    }

    redirect("/panel");
  }

  if (!data.barberia) {
    redirect("/panel");
  }

  return {
    context: data.context,
    usuario: data.usuario,
    barberia: data.barberia,
    database: data.database,
  };
});

export async function requireDuenoPanel(): Promise<PanelData> {
  const data = await requirePanel();

  if (!esDueno(data.context)) {
    redirect("/panel");
  }

  return data;
}
