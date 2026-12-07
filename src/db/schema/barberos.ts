import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";

export const barberos = pgTable(
  "barberos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    usuarioId: uuid("usuario_id"),
    nombre: text("nombre").notNull(),
    fotoUrl: text("foto_url"),
    activo: boolean("activo").default(true).notNull(),
    orden: integer("orden").default(0).notNull(),
    bufferMin: integer("buffer_min"),
    pasoAgendaMin: integer("paso_agenda_min"),
    archivedAt: timestamp("archived_at", { mode: "string", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("barberos_id_barberia_unique").on(table.id, table.barberiaId),
    index("barberos_barberia_id_idx").on(table.barberiaId),
    check(
      "barberos_buffer_min_rango",
      sql`${table.bufferMin} IS NULL OR (${table.bufferMin} >= 0 AND ${table.bufferMin} <= 60)`
    ),
    check(
      "barberos_paso_agenda_min_valor",
      sql`${table.pasoAgendaMin} IS NULL OR ${table.pasoAgendaMin} IN (15, 30)`
    ),
  ]
);
