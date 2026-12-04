import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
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
    archivedAt: timestamp("archived_at", { mode: "string", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("barberos_id_barberia_unique").on(table.id, table.barberiaId),
    index("barberos_barberia_id_idx").on(table.barberiaId),
  ]
);