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

export const servicios = pgTable(
  "servicios",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    nombre: text("nombre").notNull(),
    duracionMin: integer("duracion_min").notNull(),
    precioCentavos: integer("precio_centavos").notNull(),
    activo: boolean("activo").default(true).notNull(),
    orden: integer("orden").default(0).notNull(),
    archivedAt: timestamp("archived_at", { mode: "string", withTimezone: true }),
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("servicios_barberia_id_idx").on(table.barberiaId),
    uniqueIndex("servicios_id_barberia_unique").on(table.id, table.barberiaId),
  ]
);