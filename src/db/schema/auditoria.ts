import { sql } from "drizzle-orm";
import {
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { barberias } from "./barberias";
import { usuarios } from "./usuarios";

export const auditoria = pgTable(
  "auditoria",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    adminId: uuid("admin_id").notNull(),
    accion: text("accion").notNull(),
    barberiaId: uuid("barberia_id"),
    detalle: jsonb("detalle")
      .$type<Record<string, unknown>>()
      .default(sql`'{}'::jsonb`)
      .notNull(),
    createdAt: timestamp("created_at", {
      mode: "string",
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("auditoria_admin_id_idx").on(table.adminId),
    index("auditoria_barberia_id_idx").on(table.barberiaId),
    index("auditoria_created_at_idx").on(table.createdAt),
    foreignKey({
      name: "auditoria_admin_fk",
      columns: [table.adminId],
      foreignColumns: [usuarios.id],
    }),
    foreignKey({
      name: "auditoria_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
  ]
);
