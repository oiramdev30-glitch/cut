import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  uniqueIndex,
  foreignKey,
} from "drizzle-orm/pg-core";

import { barberias, rolEnum } from "./barberias";
import { barberos } from "./barberos";
import { usuarios } from "./usuarios";

export const invitaciones = pgTable(
  "invitaciones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    barberoId: uuid("barbero_id").notNull(),
    email: text("email"),
    rol: rolEnum("rol").default("barbero").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiraAt: timestamp("expira_at", {
      mode: "string",
      withTimezone: true,
    }).notNull(),
    usadaAt: timestamp("usada_at", {
      mode: "string",
      withTimezone: true,
    }),
    revocadaAt: timestamp("revocada_at", {
      mode: "string",
      withTimezone: true,
    }),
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
    uniqueIndex("invitaciones_token_hash_unique").on(table.tokenHash),
    index("invitaciones_barberia_id_idx").on(table.barberiaId),
    index("invitaciones_barbero_id_idx").on(table.barberoId),
    foreignKey({
      name: "invitaciones_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "invitaciones_barbero_barberia_fk",
      columns: [table.barberoId, table.barberiaId],
      foreignColumns: [barberos.id, barberos.barberiaId],
    }),
    foreignKey({
      name: "invitaciones_creada_por_fk",
      columns: [table.creadaPor],
      foreignColumns: [usuarios.id],
    }),
  ]
);
