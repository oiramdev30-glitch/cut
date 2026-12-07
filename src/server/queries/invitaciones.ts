import { and, asc, eq, gt, isNull } from "drizzle-orm";

import { barberias, barberos, invitaciones } from "../../db/schema";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";

export interface InvitacionPendiente {
  id: string;
  barberoId: string;
  barberoNombre: string;
  email: string | null;
  rol: "dueno" | "barbero";
  expiraAt: string;
  createdAt: string;
}

export interface InvitacionVigente {
  id: string;
  barberiaId: string;
  barberiaNombre: string;
  barberoId: string;
  barberoNombre: string;
  email: string | null;
  rol: "dueno" | "barbero";
  expiraAt: string;
}

export async function listInvitacionesPendientes(
  barberiaId: string,
  now: Date,
  database: Database
): Promise<InvitacionPendiente[]> {
  return database
    .select({
      id: invitaciones.id,
      barberoId: invitaciones.barberoId,
      barberoNombre: barberos.nombre,
      email: invitaciones.email,
      rol: invitaciones.rol,
      expiraAt: invitaciones.expiraAt,
      createdAt: invitaciones.createdAt,
    })
    .from(invitaciones)
    .innerJoin(
      barberos,
      and(
        eq(barberos.id, invitaciones.barberoId),
        eq(barberos.barberiaId, invitaciones.barberiaId)
      )
    )
    .where(
      tenantFilter(
        barberiaId,
        invitaciones.barberiaId,
        and(
          isNull(invitaciones.usadaAt),
          isNull(invitaciones.revocadaAt),
          gt(invitaciones.expiraAt, now.toISOString())
        )
      )
    )
    .orderBy(asc(invitaciones.createdAt));
}

/**
 * Búsqueda global por hash de token. Es la capacidad de acceso, así que es la
 * única consulta de invitaciones que no recibe `barberiaId`; a partir del
 * resultado se usa el tenant guardado en la invitación.
 */
export async function getInvitacionPorTokenHash(
  tokenHash: string,
  now: Date,
  database: Database
): Promise<InvitacionVigente | null> {
  const [row] = await database
    .select({
      id: invitaciones.id,
      barberiaId: invitaciones.barberiaId,
      barberiaNombre: barberias.nombre,
      barberoId: invitaciones.barberoId,
      barberoNombre: barberos.nombre,
      email: invitaciones.email,
      rol: invitaciones.rol,
      expiraAt: invitaciones.expiraAt,
    })
    .from(invitaciones)
    .innerJoin(
      barberias,
      eq(barberias.id, invitaciones.barberiaId)
    )
    .innerJoin(
      barberos,
      and(
        eq(barberos.id, invitaciones.barberoId),
        eq(barberos.barberiaId, invitaciones.barberiaId)
      )
    )
    .where(
      and(
        eq(invitaciones.tokenHash, tokenHash),
        isNull(invitaciones.usadaAt),
        isNull(invitaciones.revocadaAt),
        gt(invitaciones.expiraAt, now.toISOString())
      )
    )
    .limit(1);

  return row ?? null;
}
