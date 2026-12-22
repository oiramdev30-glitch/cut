import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";

import { barberias } from "./barberias";

export const barberiaModulos = pgTable(
  "barberia_modulos",
  {
    barberiaId: uuid("barberia_id").notNull(),
    modulo: text("modulo").notNull(),
    activo: boolean("activo").default(true).notNull(),
  },
  (table) => [
    primaryKey({
      name: "barberia_modulos_pk",
      columns: [table.barberiaId, table.modulo],
    }),
    check(
      "barberia_modulos_modulo_longitud",
      sql`char_length(${table.modulo}) BETWEEN 1 AND 60`
    ),
    foreignKey({
      name: "barberia_modulos_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
  ]
);
