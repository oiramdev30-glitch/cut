import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";

export const bloqueos = pgTable(
  "bloqueos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    barberoId: uuid("barbero_id"),
    inicio: timestamp("inicio", { mode: "string", withTimezone: true }).notNull(),
    fin: timestamp("fin", { mode: "string", withTimezone: true }).notNull(),
    motivo: text("motivo"),
  },
  (table) => [
    index("bloqueos_barberia_id_idx").on(table.barberiaId),
    check("bloqueos_fin_despues_inicio", sql`${table.fin} > ${table.inicio}`),
  ]
);