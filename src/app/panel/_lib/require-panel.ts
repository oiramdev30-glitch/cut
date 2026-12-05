import { redirect } from "next/navigation";

import { getDatabase } from "@/server/db";
import { getPanelBarberia } from "@/server/panel";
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

export async function requirePanel(): Promise<PanelData> {
  const context = await getSessionContext();

  if (!context) {
    const usuario = await getSessionUser();
    if (!usuario) {
      redirect("/login?next=/panel");
    }
    redirect("/panel/nueva");
  }

  const database = getDatabase();
  const barberia = await getPanelBarberia(context, database);
  if (!barberia) {
    redirect("/panel/nueva");
  }

  return {
    context,
    usuario: context.usuario,
    barberia,
    database,
  };
}

export async function requireDuenoPanel(): Promise<PanelData> {
  const data = await requirePanel();

  if (data.context.membresia.rol !== "dueno") {
    redirect("/panel");
  }

  return data;
}
