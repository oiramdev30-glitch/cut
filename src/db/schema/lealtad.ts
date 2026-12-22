import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { barberias } from "./barberias";
import { citas } from "./citas";
import { clientes } from "./clientes";
import { servicios } from "./servicios";
import { usuarios } from "./usuarios";

export const lealtadPremioTipoEnum = pgEnum("lealtad_premio_tipo", [
  "servicio_gratis",
  "descuento_porcentaje",
]);

export const lealtadServiciosCuentanEnum = pgEnum(
  "lealtad_servicios_cuentan",
  ["todos", "seleccionados"],
);

export const lealtad_config = pgTable(
  "lealtad_config",
  {
    barberiaId: uuid("barberia_id").primaryKey(),
    activa: boolean("activa").default(false).notNull(),
    metaCortes: integer("meta_cortes").notNull(),
    premioTipo: lealtadPremioTipoEnum("premio_tipo").notNull(),
    premioServicioId: uuid("premio_servicio_id"),
    premioPorcentaje: integer("premio_porcentaje"),
    premioTexto: text("premio_texto"),
    serviciosCuentan: lealtadServiciosCuentanEnum("servicios_cuentan")
      .default("todos")
      .notNull(),
    colorTarjeta: text("color_tarjeta").notNull(),
    iconoSello: text("icono_sello").notNull(),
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
    check(
      "lealtad_config_meta_rango",
      sql`${table.metaCortes} >= 2 AND ${table.metaCortes} <= 50`,
    ),
    check(
      "lealtad_config_premio_coherente",
      sql`(${table.premioTipo} = 'servicio_gratis' AND ${table.premioServicioId} IS NOT NULL AND ${table.premioPorcentaje} IS NULL) OR (${table.premioTipo} = 'descuento_porcentaje' AND ${table.premioPorcentaje} IS NOT NULL AND ${table.premioServicioId} IS NULL)`,
    ),
    check(
      "lealtad_config_porcentaje_rango",
      sql`${table.premioPorcentaje} IS NULL OR (${table.premioPorcentaje} >= 1 AND ${table.premioPorcentaje} <= 100)`,
    ),
    check(
      "lealtad_config_premio_texto_longitud",
      sql`${table.premioTexto} IS NULL OR char_length(${table.premioTexto}) <= 80`,
    ),
    check(
      "lealtad_config_color_hex",
      sql`${table.colorTarjeta} ~ '^#[0-9A-Fa-f]{6}$'`,
    ),
    check(
      "lealtad_config_icono_lista",
      sql`${table.iconoSello} IN ('tijeras', 'estrella', 'corona', 'destellos', 'premio', 'ticket')`,
    ),
    foreignKey({
      name: "lealtad_config_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "lealtad_config_premio_servicio_fk",
      columns: [table.premioServicioId, table.barberiaId],
      foreignColumns: [servicios.id, servicios.barberiaId],
    }),
  ],
);

export const lealtad_servicios = pgTable(
  "lealtad_servicios",
  {
    barberiaId: uuid("barberia_id").notNull(),
    servicioId: uuid("servicio_id").notNull(),
  },
  (table) => [
    primaryKey({
      name: "lealtad_servicios_pk",
      columns: [table.barberiaId, table.servicioId],
    }),
    foreignKey({
      name: "lealtad_servicios_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "lealtad_servicios_config_fk",
      columns: [table.barberiaId],
      foreignColumns: [lealtad_config.barberiaId],
    }),
    foreignKey({
      name: "lealtad_servicios_servicio_fk",
      columns: [table.servicioId, table.barberiaId],
      foreignColumns: [servicios.id, servicios.barberiaId],
    }),
  ],
);

export const lealtad_canjes = pgTable(
  "lealtad_canjes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    clienteId: uuid("cliente_id").notNull(),
    citaId: uuid("cita_id").notNull(),
    canjeadoPor: uuid("canjeado_por").notNull(),
    sellosUsados: integer("sellos_usados").notNull(),
    premioTipo: lealtadPremioTipoEnum("premio_tipo").notNull(),
    premioPorcentaje: integer("premio_porcentaje"),
    premioServicioId: uuid("premio_servicio_id"),
    premioServicioNombre: text("premio_servicio_nombre"),
    premioTexto: text("premio_texto"),
    totalAntesCentavos: integer("total_antes_centavos").notNull(),
    totalDespuesCentavos: integer("total_despues_centavos").notNull(),
    createdAt: timestamp("created_at", {
      mode: "string",
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("lealtad_canjes_cita_unique").on(table.citaId),
    uniqueIndex("lealtad_canjes_id_barberia_unique").on(
      table.id,
      table.barberiaId,
    ),
    index("lealtad_canjes_barberia_cliente_idx").on(
      table.barberiaId,
      table.clienteId,
    ),
    check(
      "lealtad_canjes_sellos_usados_positivos",
      sql`${table.sellosUsados} > 0`,
    ),
    check(
      "lealtad_canjes_totales_no_negativos",
      sql`${table.totalAntesCentavos} >= 0 AND ${table.totalDespuesCentavos} >= 0`,
    ),
    foreignKey({
      name: "lealtad_canjes_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "lealtad_canjes_cliente_barberia_fk",
      columns: [table.clienteId, table.barberiaId],
      foreignColumns: [clientes.id, clientes.barberiaId],
    }),
    foreignKey({
      name: "lealtad_canjes_cita_barberia_fk",
      columns: [table.citaId, table.barberiaId],
      foreignColumns: [citas.id, citas.barberiaId],
    }),
    foreignKey({
      name: "lealtad_canjes_canjeado_por_fk",
      columns: [table.canjeadoPor],
      foreignColumns: [usuarios.id],
    }),
  ],
);

export const lealtad_sellos = pgTable(
  "lealtad_sellos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    clienteId: uuid("cliente_id").notNull(),
    citaId: uuid("cita_id").notNull(),
    canjeId: uuid("canje_id"),
    createdAt: timestamp("created_at", {
      mode: "string",
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("lealtad_sellos_cita_unique").on(table.citaId),
    uniqueIndex("lealtad_sellos_id_barberia_unique").on(
      table.id,
      table.barberiaId,
    ),
    index("lealtad_sellos_barberia_cliente_idx").on(
      table.barberiaId,
      table.clienteId,
    ),
    index("lealtad_sellos_canje_idx").on(table.canjeId),
    foreignKey({
      name: "lealtad_sellos_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "lealtad_sellos_cliente_barberia_fk",
      columns: [table.clienteId, table.barberiaId],
      foreignColumns: [clientes.id, clientes.barberiaId],
    }),
    foreignKey({
      name: "lealtad_sellos_cita_barberia_fk",
      columns: [table.citaId, table.barberiaId],
      foreignColumns: [citas.id, citas.barberiaId],
    }),
    foreignKey({
      name: "lealtad_sellos_canje_barberia_fk",
      columns: [table.canjeId, table.barberiaId],
      foreignColumns: [lealtad_canjes.id, lealtad_canjes.barberiaId],
    }),
  ],
);
export const lealtad_tarjetas_acceso = pgTable(
  "lealtad_tarjetas_acceso",
  {
    barberiaId: uuid("barberia_id").notNull(),
    clienteId: uuid("cliente_id").notNull(),
    tokenHash: text("token_hash").notNull(),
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
    primaryKey({
      name: "lealtad_tarjetas_acceso_pk",
      columns: [table.barberiaId, table.clienteId],
    }),
    uniqueIndex("lealtad_tarjetas_acceso_token_unique").on(table.tokenHash),
    foreignKey({
      name: "lealtad_tarjetas_acceso_barberia_fk",
      columns: [table.barberiaId],
      foreignColumns: [barberias.id],
    }),
    foreignKey({
      name: "lealtad_tarjetas_acceso_cliente_barberia_fk",
      columns: [table.clienteId, table.barberiaId],
      foreignColumns: [clientes.id, clientes.barberiaId],
    }),
  ],
);
