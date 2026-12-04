import { and, eq, type SQL } from "drizzle-orm";
import type { AnyColumn } from "drizzle-orm";

export type BarberiaId = string;

/**
 * Filtro base de aislamiento multi-tenant.
 *
 * Todas las queries de negocio deben incluir este filtro sobre su tabla
 * principal. Si se pasa una condición adicional, se combina con AND.
 */
export function tenantFilter(
  barberiaId: BarberiaId,
  column: AnyColumn,
  condition?: SQL
): SQL {
  const scoped = eq(column, barberiaId);
  return condition ? (and(scoped, condition) ?? scoped) : scoped;
}
