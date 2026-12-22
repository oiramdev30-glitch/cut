import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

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
export const barberias = pgTable(
  "barberias",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nombre: text("nombre").notNull(),
    slug: text("slug").unique().notNull(),
    timezone: text("timezone").default("America/Mexico_City").notNull(),
    telefonoWhatsapp: text("telefono_whatsapp"),
    direccion: text("direccion"),
    logoPath: text("logo_path"),
    colorAcento: text("color_acento"),
    descripcion: text("descripcion"),
    instagram: text("instagram"),
    pasoAgendaMin: integer("paso_agenda_min").default(15).notNull(),
    antelacionMinMin: integer("antelacion_min_min").default(60).notNull(),
    anticipacionMaxDias: integer("anticipacion_max_dias").default(30).notNull(),
    horasLimiteCancelacion: integer("horas_limite_cancelacion")
      .default(2)
      .notNull(),
    bufferMin: integer("buffer_min").default(0).notNull(),
    activa: boolean("activa").default(true).notNull(),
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
      "barberias_color_acento_hex",
      sql`${table.colorAcento} IS NULL OR ${table.colorAcento} ~ '^#[0-9A-Fa-f]{6}$'`
    ),
    check(
      "barberias_descripcion_longitud",
      sql`${table.descripcion} IS NULL OR char_length(${table.descripcion}) <= 280`
    ),
    check(
      "barberias_instagram_longitud",
      sql`${table.instagram} IS NULL OR char_length(${table.instagram}) <= 200`
    ),
  ]
);
