import { pgTable, uuid, text, uniqueIndex } from "drizzle-orm/pg-core";

export const clientes = pgTable(
  "clientes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    nombre: text("nombre").notNull(),
    telefonoE164: text("telefono_e164").notNull(),
    notas: text("notas"),
  },
  (table) => [
    uniqueIndex("clientes_barberia_telefono_unique").on(
      table.barberiaId,
      table.telefonoE164
    ),
    uniqueIndex("clientes_id_barberia_unique").on(
      table.id,
      table.barberiaId
    ),
  ]
);