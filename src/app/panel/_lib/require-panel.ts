import { redirect } from "next/navigation";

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

export async function requirePanel(): Promise<PanelData> {
  const database = getDatabase();
  const context = await getSessionContext();

  if (!context) {
    const usuario = await getSessionUser();
    if (!usuario) {
      redirect("/login?next=/panel");
    }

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
}

export async function requireDuenoPanel(): Promise<PanelData> {
  const data = await requirePanel();

  if (!esDueno(data.context)) {
    redirect("/panel");
  }

  return data;
}
