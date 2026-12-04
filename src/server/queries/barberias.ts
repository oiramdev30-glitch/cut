import { and, eq } from "drizzle-orm";

import { barberias } from "../../db/schema";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";

export type Barberia = typeof barberias.$inferSelect;

export async function getBarberiaBySlug(
  slug: string,
  database: Database
): Promise<Barberia | null> {
  const [row] = await database
    .select()
    .from(barberias)
    .where(and(eq(barberias.slug, slug), eq(barberias.activa, true)))
    .limit(1);

  return row ?? null;
}

export async function getBarberiaById(
  barberiaId: string,
  database: Database
): Promise<Barberia | null> {
  const [row] = await database
    .select()
    .from(barberias)
    .where(tenantFilter(barberiaId, barberias.id))
    .limit(1);

  return row ?? null;
}
