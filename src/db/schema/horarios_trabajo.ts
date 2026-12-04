import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  integer,
  text,
  index,
  check,
} from "drizzle-orm/pg-core";

export const horarios_trabajo = pgTable(
  "horarios_trabajo",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barberiaId: uuid("barberia_id").notNull(),
    barberoId: uuid("barbero_id"),
    diaSemana: integer("dia_semana").notNull(), // 0-6, 0 = domingo
    horaInicio: text("hora_inicio").notNull(), // HH:mm
    horaFin: text("hora_fin").notNull(), // HH:mm
  },
  (table) => [
    index("horarios_trabajo_barberia_id_idx").on(table.barberiaId),
    check(
      "horarios_hora_fin_despues_inicio",
      sql`${table.horaFin} > ${table.horaInicio}`
    ),
  ]
);