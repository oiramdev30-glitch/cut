import {
  pgTable,
  uuid,
  varchar,
  integer,
  index,
} from "drizzle-orm/pg-core";

export const cita_servicios = pgTable(
  "cita_servicios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    citaId: uuid("cita_id").notNull(),
    servicioId: uuid("servicio_id").notNull(),
    nombre: varchar("nombre", { length: 256 }).notNull(),
    duracionMin: integer("duracion_min").notNull(),
    precioCentavos: integer("precio_centavos").notNull(),
  },
  (table) => [
    index("cita_servicios_cita_id_idx").on(table.citaId),
    index("cita_servicios_servicio_id_idx").on(table.servicioId),
  ]
);