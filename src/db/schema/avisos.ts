import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { barberias } from "./barberias";

export const avisoTipoEnum = pgEnum("aviso_tipo", ["info", "importante"]);

export const avisos = pgTable(
  "avisos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    texto: text("texto").notNull(),
    tipo: avisoTipoEnum("tipo").default("info").notNull(),
    inicioAt: timestamp("inicio_at", {
      mode: "string",
      withTimezone: true,
    }),
    finAt: timestamp("fin_at", {
      mode: "string",
      withTimezone: true,
    }),
    activo: boolean("activo").default(true).notNull(),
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
    index("avisos_barberia_id_idx").on(table.barberiaId),
    check(
      "avisos_texto_longitud",
      sql`char_length(${table.texto}) BETWEEN 1 AND 200`
    ),
    check(
      "avisos_fin_despues_inicio",
      sql`${table.finAt} IS NULL OR ${table.inicioAt} IS NULL OR ${table.finAt} > ${table.inicioAt}`
    ),
    foreignKey({
      name: "avisos_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
  ]
);
