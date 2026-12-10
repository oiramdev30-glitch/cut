import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { barberias } from "./barberias";
import { usuarios } from "./usuarios";

export const planSuscripcionEnum = pgEnum("plan_suscripcion", [
  "prueba",
  "basico",
  "pro",
]);

export const pagoEstadoEnum = pgEnum("pago_estado", [
  "pendiente",
  "pagado",
  "exento",
]);

export const suscripciones = pgTable(
  "suscripciones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    plan: planSuscripcionEnum("plan").default("prueba").notNull(),
    inicioAt: timestamp("inicio_at", {
      mode: "string",
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
    venceAt: timestamp("vence_at", {
      mode: "string",
      withTimezone: true,
    }),
    pagoEstado: pagoEstadoEnum("pago_estado").default("pendiente").notNull(),
    montoCentavos: integer("monto_centavos"),
    actualizadaPor: uuid("actualizada_por"),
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
    uniqueIndex("suscripciones_barberia_id_unique").on(table.barberiaId),
    index("suscripciones_vence_at_idx").on(table.venceAt),
    check(
      "suscripciones_monto_centavos_no_negativo",
      sql`${table.montoCentavos} IS NULL OR ${table.montoCentavos} >= 0`
    ),
    foreignKey({
      name: "suscripciones_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "suscripciones_actualizada_por_fk",
      columns: [table.actualizadaPor],
      foreignColumns: [usuarios.id],
    }),
  ]
);
