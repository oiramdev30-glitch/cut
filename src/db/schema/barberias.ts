import { pgTable, uuid, text, integer, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";

export const rolEnum = pgEnum("rol", ["dueno", "barbero"]);

export const estadoCitaEnum = pgEnum("estado", [
  "confirmada",
  "cancelada_cliente",
  "cancelada_negocio",
  "completada",
  "no_asistio",
]);

export const origenCitaEnum = pgEnum("origen", ["web", "manual"]);

// Tabla: barberias - es la tabla base, PK uuid defaultRandom()
export const barberias = pgTable("barberias", {
  id: uuid("id").defaultRandom().primaryKey(),
  nombre: text("nombre").notNull(),
  slug: text("slug").unique().notNull(),
  timezone: text("timezone").default("America/Mexico_City").notNull(),
  telefonoWhatsapp: text("telefono_whatsapp"),
  direccion: text("direccion"),
  pasoAgendaMin: integer("paso_agenda_min").default(15).notNull(),
  antelacionMinMin: integer("antelacion_min_min").default(60).notNull(),
  anticipacionMaxDias: integer("anticipacion_max_dias").default(30).notNull(),
  horasLimiteCancelacion: integer("horas_limite_cancelacion").default(2).notNull(),
  bufferMin: integer("buffer_min").default(0).notNull(),
  activa: boolean("activa").default(true).notNull(),
  createdAt: timestamp("created_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string", withTimezone: true }).defaultNow().notNull(),
});