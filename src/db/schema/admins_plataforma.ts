import {
  foreignKey,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { usuarios } from "./usuarios";

export const adminsPlataforma = pgTable(
  "admins_plataforma",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    usuarioId: uuid("usuario_id").notNull(),
    createdAt: timestamp("created_at", {
      mode: "string",
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", {
      mode: "string",
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("admins_plataforma_usuario_id_unique").on(table.usuarioId),
    foreignKey({
      name: "admins_plataforma_usuario_fk",
      columns: [table.usuarioId],
      foreignColumns: [usuarios.id],
    }),
  ]
);
