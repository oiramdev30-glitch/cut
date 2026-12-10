import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { barberias } from "./barberias";
import { usuarios } from "./usuarios";

export const notasAdmin = pgTable(
  "notas_admin",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    texto: text("texto").notNull(),
    creadaPor: uuid("creada_por").notNull(),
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
    index("notas_admin_barberia_id_idx").on(table.barberiaId),
    check(
      "notas_admin_texto_longitud",
      sql`char_length(${table.texto}) BETWEEN 1 AND 2000`
    ),
    foreignKey({
      name: "notas_admin_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "notas_admin_creada_por_fk",
      columns: [table.creadaPor],
      foreignColumns: [usuarios.id],
    }),
  ]
);
