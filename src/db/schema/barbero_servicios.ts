import {
  pgTable,
  uuid,
  integer,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";

export const barbero_servicios = pgTable(
  "barbero_servicios",
  {
    barberoId: uuid("barbero_id").notNull(),
    servicioId: uuid("servicio_id").notNull(),
    duracionMinOverride: integer("duracion_min_override"),
    precioCentavosOverride: integer("precio_centavos_override"),
  },
  (table) => [
    primaryKey({
      name: "barbero_servicios_pk",
      columns: [table.barberoId, table.servicioId],
    }),
    index("barbero_servicios_servicio_id_idx").on(table.servicioId),
  ]
);