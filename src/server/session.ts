import { and, asc, eq } from "drizzle-orm";
import { cache } from "react";

import { sanitizeConnectionError } from "../db/connection-errors";
import { barberos, membresias, usuarios } from "../db/schema";
import type { Database } from "./db";

export type RolMembresia = "dueno" | "barbero";

export interface UsuarioSesion {
  id: string;
  nombre: string;
  email: string;
}

export interface MembresiaSesion {
  barberiaId: string;
  rol: RolMembresia;
}

export interface SessionContext {
  usuario: UsuarioSesion;
  membresia: MembresiaSesion;
  barberoId: string | null;
}

export interface SessionUserInput {
  id: string;
  email: string;
  nombre?: string | null;
}

interface SupabaseUserLike {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

function nombreDesdeUsuario(usuario: SessionUserInput): string {
  const nombre = usuario.nombre?.trim();
  if (nombre) {
    return nombre.slice(0, 200);
  }

  const local = usuario.email.split("@")[0]?.trim();
  return local ? local.slice(0, 200) : "Dueño";
}

export async function upsertUsuario(
  usuario: SessionUserInput,
  database: Database
): Promise<UsuarioSesion> {
  const nombre = nombreDesdeUsuario(usuario);

  const [row] = await database
    .insert(usuarios)
    .values({
      id: usuario.id,
      email: usuario.email,
      nombre,
    })
    .onConflictDoUpdate({
      target: usuarios.id,
      set: {
        email: usuario.email,
        nombre,
        updatedAt: new Date().toISOString(),
      },
    })
    .returning({
      id: usuarios.id,
      nombre: usuarios.nombre,
      email: usuarios.email,
    });

  return row;
}

export async function upsertUsuarioDesdeAuth(
  user: SupabaseUserLike,
  database: Database
): Promise<UsuarioSesion | null> {
  const input = toSessionUser(user);
  if (!input) {
    return null;
  }

  return upsertUsuario(input, database);
}

export async function getMembresia(
  usuarioId: string,
  database: Database
): Promise<MembresiaSesion | null> {
  const [row] = await database
    .select({
      barberiaId: membresias.barberiaId,
      rol: membresias.rol,
    })
    .from(membresias)
    .where(eq(membresias.usuarioId, usuarioId))
    .orderBy(asc(membresias.rol), asc(membresias.createdAt))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    barberiaId: row.barberiaId,
    rol: row.rol === 0 ? "dueno" : "barbero",
  };
}

export async function getBarberoIdForUsuario(
  usuarioId: string,
  barberiaId: string,
  database: Database
): Promise<string | null> {
  const [row] = await database
    .select({ id: barberos.id })
    .from(barberos)
    .where(
      and(
        eq(barberos.barberiaId, barberiaId),
        eq(barberos.usuarioId, usuarioId)
      )
    )
    .limit(1);

  return row?.id ?? null;
}

export async function resolveSessionContext(
  usuario: SessionUserInput,
  database: Database
): Promise<SessionContext | null> {
  const usuarioGuardado = await upsertUsuario(usuario, database);
  const membresia = await getMembresia(usuarioGuardado.id, database);

  if (!membresia) {
    return null;
  }

  const barberoId = await getBarberoIdForUsuario(
    usuarioGuardado.id,
    membresia.barberiaId,
    database
  );

  return { usuario: usuarioGuardado, membresia, barberoId };
}

function toSessionUser(user: SupabaseUserLike): SessionUserInput | null {
  if (!user.email) {
    return null;
  }

  const metadata = user.user_metadata;
  const nombre =
    typeof metadata?.nombre === "string"
      ? metadata.nombre
      : typeof metadata?.full_name === "string"
        ? metadata.full_name
        : null;

  return {
    id: user.id,
    email: user.email,
    nombre,
  };
}

export const getSessionUser = cache(
  async (): Promise<UsuarioSesion | null> => {
    const [{ createClient }, { getDatabase }] = await Promise.all([
      import("../lib/supabase/server"),
      import("./db"),
    ]);

    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    try {
      return await upsertUsuarioDesdeAuth(user, getDatabase());
    } catch (error) {
      console.error("No se pudo registrar el usuario de la sesión.", {
        message: sanitizeConnectionError(error),
      });
      return null;
    }
  }
);

export const getSessionContext = cache(
  async (): Promise<SessionContext | null> => {
    const usuario = await getSessionUser();
    if (!usuario) {
      return null;
    }

    const { getDatabase } = await import("./db");
    const database = getDatabase();
    const membresia = await getMembresia(usuario.id, database);

    if (!membresia) {
      return null;
    }

    const barberoId = await getBarberoIdForUsuario(
      usuario.id,
      membresia.barberiaId,
      database
    );

    return { usuario, membresia, barberoId };
  }
);
