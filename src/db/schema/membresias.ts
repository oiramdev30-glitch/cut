import {
  pgTable,
  uuid,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const membresias = pgTable(
  "membresias",
  {
    barberiaId: uuid("barberia_id").notNull(),
    usuarioId: uuid("usuario_id").notNull(),
    rol: integer("rol").notNull(), // usaremos 0=dueno, 1=barbero
    createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("membresias_barberia_usuario_unique").on(
      table.barberiaId,
      table.usuarioId
    ),
    index("membresias_usuario_id_idx").on(table.usuarioId),
  ]
);