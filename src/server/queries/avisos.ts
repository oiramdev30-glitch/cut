import { and, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";

import { avisos } from "../../db/schema";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";

export type Aviso = typeof avisos.$inferSelect;

export async function listAvisosPanel(
  barberiaId: string,
  database: Database
): Promise<Aviso[]> {
  return database
    .select()
    .from(avisos)
    .where(tenantFilter(barberiaId, avisos.barberiaId))
    .orderBy(desc(avisos.createdAt));
}

export async function listAvisosVigentes(
  barberiaId: string,
  database: Database,
  now: Date = new Date()
): Promise<Aviso[]> {
  const instante = now.toISOString();

  return database
    .select()
    .from(avisos)
    .where(
      tenantFilter(
        barberiaId,
        avisos.barberiaId,
        and(
          eq(avisos.activo, true),
          or(isNull(avisos.inicioAt), lte(avisos.inicioAt, instante)),
          or(isNull(avisos.finAt), gte(avisos.finAt, instante))
        )
      )
    )
    .orderBy(
      desc(sql`CASE WHEN ${avisos.tipo} = 'importante' THEN 1 ELSE 0 END`),
      desc(avisos.createdAt)
    );
}
