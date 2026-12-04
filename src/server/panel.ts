import type { Database } from "./db";
import { getBarberiaById } from "./queries/barberias";
import type { Barberia } from "./queries/barberias";
import type { SessionContext } from "./session";

export async function getPanelBarberia(
  context: SessionContext,
  database: Database
): Promise<Barberia | null> {
  return getBarberiaById(context.membresia.barberiaId, database);
}
