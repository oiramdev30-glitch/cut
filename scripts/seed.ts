import { config } from "dotenv";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { sanitizeConnectionError } from "../src/db/connection-errors";
import {
  assertValidDatabaseUrl,
  isLocalDatabaseUrl,
  usesTransactionPooler,
} from "../src/db/connection-options";
import * as schema from "../src/db/schema";

config({ path: ".env.local" });

const { barberias, barberos, servicios, barbero_servicios, horarios_trabajo } =
  schema;

interface NamedRow {
  id: string;
  nombre: string;
}

async function ensureBarbero(
  db: ReturnType<typeof drizzle<typeof schema>>,
  barberiaId: string,
  nombre: string,
  orden: number
): Promise<NamedRow> {
  const existing = await db
    .select()
    .from(barberos)
    .where(and(eq(barberos.barberiaId, barberiaId), eq(barberos.nombre, nombre)))
    .limit(1);

  if (existing[0]) {
    await db
      .update(barberos)
      .set({ activo: true, orden, archivedAt: null })
      .where(eq(barberos.id, existing[0].id));
    return { id: existing[0].id, nombre };
  }

  const [inserted] = await db
    .insert(barberos)
    .values({ barberiaId, nombre, orden })
    .returning();

  return { id: inserted.id, nombre };
}

async function ensureServicio(
  db: ReturnType<typeof drizzle<typeof schema>>,
  barberiaId: string,
  nombre: string,
  duracionMin: number,
  precioCentavos: number,
  orden: number
): Promise<NamedRow> {
  const existing = await db
    .select()
    .from(servicios)
    .where(
      and(eq(servicios.barberiaId, barberiaId), eq(servicios.nombre, nombre))
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(servicios)
      .set({ activo: true, duracionMin, precioCentavos, orden, archivedAt: null })
      .where(eq(servicios.id, existing[0].id));
    return { id: existing[0].id, nombre };
  }

  const [inserted] = await db
    .insert(servicios)
    .values({ barberiaId, nombre, duracionMin, precioCentavos, orden })
    .returning();

  return { id: inserted.id, nombre };
}

async function ensureHorario(
  db: ReturnType<typeof drizzle<typeof schema>>,
  barberiaId: string,
  barberoId: string,
  diaSemana: number,
  horaInicio: string,
  horaFin: string
): Promise<void> {
  const existing = await db
    .select()
    .from(horarios_trabajo)
    .where(
      and(
        eq(horarios_trabajo.barberiaId, barberiaId),
        eq(horarios_trabajo.barberoId, barberoId),
        eq(horarios_trabajo.diaSemana, diaSemana),
        eq(horarios_trabajo.horaInicio, horaInicio),
        eq(horarios_trabajo.horaFin, horaFin)
      )
    )
    .limit(1);

  if (!existing[0]) {
    await db.insert(horarios_trabajo).values({
      barberiaId,
      barberoId,
      diaSemana,
      horaInicio,
      horaFin,
    });
  }
}

async function main(): Promise<void> {
  const url = assertValidDatabaseUrl(process.env.DATABASE_URL);

  if (!isLocalDatabaseUrl(url)) {
    const host = new URL(url).hostname;
    throw new Error(
      `db:seed solo puede ejecutarse contra PostgreSQL local; DATABASE_URL apunta a ${host}.`
    );
  }

  const client = postgres(url, {
    max: 1,
    prepare: !usesTransactionPooler(url),
  });
  const db = drizzle(client, { schema });

  try {
    const [barberia] = await db
      .insert(barberias)
      .values({
        nombre: "Barbería Demo",
        slug: "demo",
        timezone: "America/Mexico_City",
      })
      .onConflictDoUpdate({
        target: barberias.slug,
        set: {
          nombre: "Barbería Demo",
          timezone: "America/Mexico_City",
          activa: true,
        },
      })
      .returning();

    const barberoRows = [
      await ensureBarbero(db, barberia.id, "Carlos", 1),
      await ensureBarbero(db, barberia.id, "Miguel", 2),
    ];

    const servicioRows = [
      await ensureServicio(db, barberia.id, "Corte", 30, 15000, 1),
      await ensureServicio(db, barberia.id, "Barba", 20, 8000, 2),
      await ensureServicio(db, barberia.id, "Corte + Barba", 45, 20000, 3),
    ];

    for (const barbero of barberoRows) {
      for (const servicio of servicioRows) {
        await db
          .insert(barbero_servicios)
          .values({ barberoId: barbero.id, servicioId: servicio.id })
          .onConflictDoNothing({
            target: [barbero_servicios.barberoId, barbero_servicios.servicioId],
          });
      }
    }

    const bloques = [
      { inicio: "10:00", fin: "14:00" },
      { inicio: "15:00", fin: "20:00" },
    ];

    for (const barbero of barberoRows) {
      for (let diaSemana = 1; diaSemana <= 6; diaSemana += 1) {
        for (const bloque of bloques) {
          await ensureHorario(
            db,
            barberia.id,
            barbero.id,
            diaSemana,
            bloque.inicio,
            bloque.fin
          );
        }
      }
    }

    console.log(
      `Seed listo: barbería ${barberia.slug} con ${barberoRows.length} barberos y ${servicioRows.length} servicios.`
    );
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(sanitizeConnectionError(error));
  process.exitCode = 1;
});
