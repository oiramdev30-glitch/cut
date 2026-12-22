import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
  uniqueIndex,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";

import { barberias } from "./barberias";
import { barberos } from "./barberos";
import { clientes } from "./clientes";

export const citas = pgTable(
  "citas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    barberoId: uuid("barbero_id"),
    clienteId: uuid("cliente_id"),
    inicio: timestamp("inicio", { mode: "string", withTimezone: true }).notNull(),
    fin: timestamp("fin", { mode: "string", withTimezone: true }).notNull(),
    estado: varchar("estado", { length: 20 }).default("confirmada"),
    origen: varchar("origen", { length: 10 }).default("web"),
    notas: varchar("notas", { length: 500 }),
    tokenHash: varchar("token_hash", { length: 255 }),
    recordatorioEnviadoAt: timestamp("recordatorio_enviado_at", { mode: "string", withTimezone: true }),
    canceladaAt: timestamp("cancelada_at", { mode: "string", withTimezone: true }),
    totalCentavos: integer("total_centavos"),
  },
  (table) => [
    uniqueIndex("citas_token_hash_unique").on(table.tokenHash),
    uniqueIndex("citas_id_barberia_unique").on(table.id, table.barberiaId),
    index("citas_barberia_id_idx").on(table.barberiaId),
    index("citas_barbero_id_idx").on(table.barberoId),
    index("citas_cliente_id_idx").on(table.clienteId),
    foreignKey({
      name: "citas_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "citas_barbero_barberia_fk",
      columns: [table.barberoId, table.barberiaId],
      foreignColumns: [barberos.id, barberos.barberiaId],
    }),
    foreignKey({
      name: "citas_cliente_barberia_fk",
      columns: [table.clienteId, table.barberiaId],
      foreignColumns: [clientes.id, clientes.barberiaId],
    }),
    check("citas_fin_despues_inicio", sql`${table.fin} > ${table.inicio}`),
  ]
);