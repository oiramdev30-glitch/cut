import { and, asc, eq, isNull } from "drizzle-orm";

import { barbero_servicios, barberos, servicios } from "../../db/schema";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";

export type Servicio = typeof servicios.$inferSelect;
export type Barbero = typeof barberos.$inferSelect;

export async function listServicios(
  barberiaId: string,
  database: Database
): Promise<Servicio[]> {
  return database
    .select()
    .from(servicios)
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        and(eq(servicios.activo, true), isNull(servicios.archivedAt))
      )
    )
    .orderBy(asc(servicios.orden), asc(servicios.nombre));
}

export async function listBarberos(
  barberiaId: string,
  database: Database
): Promise<Barbero[]> {
  return database
    .select()
    .from(barberos)
    .where(
      tenantFilter(
        barberiaId,
        barberos.barberiaId,
        and(eq(barberos.activo, true), isNull(barberos.archivedAt))
      )
    )
    .orderBy(asc(barberos.orden), asc(barberos.nombre));
}

export async function getBarberoById(
  barberiaId: string,
  barberoId: string,
  database: Database
): Promise<Barbero | null> {
  const [row] = await database
    .select()
    .from(barberos)
    .where(
      tenantFilter(
        barberiaId,
        barberos.barberiaId,
        and(
          eq(barberos.id, barberoId),
          eq(barberos.activo, true),
          isNull(barberos.archivedAt)
        )
      )
    )
    .limit(1);

  return row ?? null;
}

export async function getServicio(
  barberiaId: string,
  servicioId: string,
  database: Database
): Promise<Servicio | null> {
  const [row] = await database
    .select()
    .from(servicios)
    .where(
      tenantFilter(
        barberiaId,
        servicios.barberiaId,
        and(
          eq(servicios.id, servicioId),
          eq(servicios.activo, true),
          isNull(servicios.archivedAt)
        )
      )
    )
    .limit(1);

  return row ?? null;
}

export interface EffectiveService {
  servicio: Servicio;
  duracionMin: number;
  precioCentavos: number;
}

export async function getServicioForBarber(
  barberiaId: string,
  barberoId: string,
  servicioId: string,
  database: Database
): Promise<EffectiveService | null> {
  const [barbero, servicio] = await Promise.all([
    getBarberoById(barberiaId, barberoId, database),
    getServicio(barberiaId, servicioId, database),
  ]);

  if (!barbero || !servicio) {
    return null;
  }

  const [override] = await database
    .select()
    .from(barbero_servicios)
    .where(
      and(
        eq(barbero_servicios.barberoId, barberoId),
        eq(barbero_servicios.servicioId, servicioId)
      )
    )
    .limit(1);

  return {
    servicio,
    duracionMin: override?.duracionMinOverride ?? servicio.duracionMin,
    precioCentavos:
      override?.precioCentavosOverride ?? servicio.precioCentavos,
  };
}
