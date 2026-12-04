import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  barbero_servicios,
  barberias,
  barberos,
  bloqueos,
  citas,
  clientes,
  horarios_trabajo,
  membresias,
  servicios,
  usuarios,
} from "../src/db/schema";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

const BARBERIA_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BARBERIA_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const BARBERO_1 = "11111111-1111-4111-8111-111111111111";
const BARBERO_2 = "22222222-2222-4222-8222-222222222222";
const BARBERO_B = "77777777-7777-4777-8777-777777777777";
const CLIENTE_A = "33333333-3333-4333-8333-333333333333";
const CLIENTE_B = "66666666-6666-4666-8666-666666666666";
const USUARIO_A = "44444444-4444-4444-8444-444444444444";
const SERVICIO_A = "55555555-5555-4555-8555-555555555555";

async function seed(): Promise<void> {
  await db.insert(barberias).values([
    { id: BARBERIA_A, nombre: "Barbería A", slug: "barberia-a" },
    { id: BARBERIA_B, nombre: "Barbería B", slug: "barberia-b" },
  ]);
  await db.insert(barberos).values([
    { id: BARBERO_1, barberiaId: BARBERIA_A, nombre: "Barbero 1" },
    { id: BARBERO_2, barberiaId: BARBERIA_A, nombre: "Barbero 2" },
    { id: BARBERO_B, barberiaId: BARBERIA_B, nombre: "Barbero B" },
  ]);
  await db.insert(clientes).values([
    {
      id: CLIENTE_A,
      barberiaId: BARBERIA_A,
      nombre: "Cliente A",
      telefonoE164: "+523312345678",
    },
    {
      id: CLIENTE_B,
      barberiaId: BARBERIA_B,
      nombre: "Cliente B",
      telefonoE164: "+523398765432",
    },
  ]);
}

async function insertCita(
  overrides: Partial<typeof citas.$inferInsert> = {}
) {
  return db
    .insert(citas)
    .values({
      barberiaId: BARBERIA_A,
      barberoId: BARBERO_1,
      clienteId: CLIENTE_A,
      inicio: "2026-01-15T16:00:00Z",
      fin: "2026-01-15T17:00:00Z",
      estado: "confirmada",
      ...overrides,
    })
    .returning();
}

beforeEach(async () => {
  await truncateAll();
  await seed();
});

afterAll(async () => {
  await testClient.end();
});

describe("Citas - Constraint de solapamiento", () => {
  it("permite dos citas consecutivas del mismo barbero que se tocan en el borde", async () => {
    await insertCita({
      inicio: "2026-01-15T15:30:00Z",
      fin: "2026-01-15T16:00:00Z",
    });

    await expect(
      insertCita({
        inicio: "2026-01-15T16:00:00Z",
        fin: "2026-01-15T16:30:00Z",
      })
    ).resolves.toHaveLength(1);
  });

  it("falla al traslapar dos citas confirmadas del mismo barbero", async () => {
    await insertCita({
      inicio: "2026-01-15T16:00:00Z",
      fin: "2026-01-15T17:00:00Z",
    });

    const overlapping = insertCita({
      inicio: "2026-01-15T16:30:00Z",
      fin: "2026-01-15T17:30:00Z",
    });

    await expect(overlapping).rejects.toMatchObject({
      cause: { code: "23P01", constraint_name: "citas_sin_traslape" },
    });
  });

  it("una cita cancelada libera el hueco para otra confirmada", async () => {
    const [creada] = await insertCita({
      inicio: "2026-01-15T16:00:00Z",
      fin: "2026-01-15T17:00:00Z",
    });

    await db
      .update(citas)
      .set({ estado: "cancelada_cliente" })
      .where(eq(citas.id, creada.id));

    await expect(
      insertCita({
        inicio: "2026-01-15T16:00:00Z",
        fin: "2026-01-15T17:00:00Z",
      })
    ).resolves.toHaveLength(1);
  });

  it("permite dos citas traslapadas de barberos distintos", async () => {
    await insertCita({
      barberoId: BARBERO_1,
      inicio: "2026-01-15T16:00:00Z",
      fin: "2026-01-15T17:00:00Z",
    });

    await expect(
      insertCita({
        barberoId: BARBERO_2,
        inicio: "2026-01-15T16:00:00Z",
        fin: "2026-01-15T17:00:00Z",
      })
    ).resolves.toHaveLength(1);
  });

  it("con 5 inserciones concurrentes al mismo hueco, exactamente una tiene éxito", async () => {
    const attempts = Array.from({ length: 5 }, () =>
      insertCita({
        inicio: "2026-01-15T16:00:00Z",
        fin: "2026-01-15T17:00:00Z",
      })
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    for (const result of rejected) {
      expect(result).toMatchObject({
        status: "rejected",
        reason: { cause: { code: "23P01" } },
      });
    }
  });

  it("no permite duplicar teléfono en la misma barbería, pero sí en barberías distintas", async () => {
    await db.insert(clientes).values({
      barberiaId: BARBERIA_A,
      nombre: "Cliente duplicado",
      telefonoE164: "+523399999999",
    });

    await expect(
      db.insert(clientes).values({
        barberiaId: BARBERIA_A,
        nombre: "Cliente duplicado 2",
        telefonoE164: "+523399999999",
      })
    ).rejects.toMatchObject({
      cause: {
        code: "23505",
        constraint_name: "clientes_barberia_telefono_unique",
      },
    });

    await expect(
      db
        .insert(clientes)
        .values({
          barberiaId: BARBERIA_B,
          nombre: "Cliente en otra barbería",
          telefonoE164: "+523399999999",
        })
        .returning()
    ).resolves.toHaveLength(1);
  });
});

describe("Integridad multi-tenant y constraints de auditoría", () => {
  it("rechaza una cita de la barbería A con un barbero de la barbería B", async () => {
    await expect(
      insertCita({ barberiaId: BARBERIA_A, barberoId: BARBERO_B })
    ).rejects.toMatchObject({
      cause: {
        code: "23503",
        constraint_name: "citas_barbero_barberia_fk",
      },
    });
  });

  it("rechaza una cita de la barbería A con un cliente de la barbería B", async () => {
    await expect(
      insertCita({ barberiaId: BARBERIA_A, clienteId: CLIENTE_B })
    ).rejects.toMatchObject({
      cause: {
        code: "23503",
        constraint_name: "citas_cliente_barberia_fk",
      },
    });
  });

  it("rechaza citas con fin <= inicio", async () => {
    await expect(
      insertCita({
        inicio: "2026-01-15T17:00:00Z",
        fin: "2026-01-15T16:00:00Z",
      })
    ).rejects.toMatchObject({
      cause: {
        code: "23514",
        constraint_name: "citas_fin_despues_inicio",
      },
    });
  });

  it("rechaza bloqueos con fin <= inicio", async () => {
    await expect(
      db.insert(bloqueos).values({
        barberiaId: BARBERIA_A,
        barberoId: BARBERO_1,
        inicio: "2026-01-15T17:00:00Z",
        fin: "2026-01-15T16:00:00Z",
      })
    ).rejects.toMatchObject({
      cause: {
        code: "23514",
        constraint_name: "bloqueos_fin_despues_inicio",
      },
    });
  });

  it("rechaza horarios con hora_fin <= hora_inicio", async () => {
    await expect(
      db.insert(horarios_trabajo).values({
        barberiaId: BARBERIA_A,
        barberoId: BARBERO_1,
        diaSemana: 1,
        horaInicio: "10:00",
        horaFin: "09:00",
      })
    ).rejects.toMatchObject({
      cause: {
        code: "23514",
        constraint_name: "horarios_hora_fin_despues_inicio",
      },
    });
  });

  it("rechaza token_hash duplicado", async () => {
    await insertCita({
      tokenHash: "token-repetido",
      inicio: "2026-01-15T16:00:00Z",
      fin: "2026-01-15T17:00:00Z",
    });

    await expect(
      insertCita({
        tokenHash: "token-repetido",
        inicio: "2026-01-15T17:00:00Z",
        fin: "2026-01-15T18:00:00Z",
      })
    ).rejects.toMatchObject({
      cause: {
        code: "23505",
        constraint_name: "citas_token_hash_unique",
      },
    });
  });

  it("rechaza membresías duplicadas (barberia_id, usuario_id)", async () => {
    await db.insert(usuarios).values({
      id: USUARIO_A,
      nombre: "Usuario A",
      email: "usuario@example.com",
    });

    await db.insert(membresias).values({
      barberiaId: BARBERIA_A,
      usuarioId: USUARIO_A,
      rol: 0,
    });

    await expect(
      db.insert(membresias).values({
        barberiaId: BARBERIA_A,
        usuarioId: USUARIO_A,
        rol: 1,
      })
    ).rejects.toMatchObject({
      cause: {
        code: "23505",
        constraint_name: "membresias_barberia_usuario_unique",
      },
    });
  });

  it("rechaza barbero_servicios duplicado (PK compuesta)", async () => {
    await db.insert(servicios).values({
      id: SERVICIO_A,
      barberiaId: BARBERIA_A,
      nombre: "Corte",
      duracionMin: 30,
      precioCentavos: 10000,
    });

    await db.insert(barbero_servicios).values({
      barberoId: BARBERO_1,
      servicioId: SERVICIO_A,
    });

    await expect(
      db.insert(barbero_servicios).values({
        barberoId: BARBERO_1,
        servicioId: SERVICIO_A,
      })
    ).rejects.toMatchObject({
      cause: {
        code: "23505",
        constraint_name: "barbero_servicios_pk",
      },
    });
  });

  it("las 5 inserciones concurrentes usan conexiones distintas del pool", async () => {
    const attempts = Array.from({ length: 5 }, (_, index) => {
      const day = String(index + 1).padStart(2, "0");
      return testClient<{ pid: number }[]>`
        INSERT INTO citas (barberia_id, barbero_id, cliente_id, inicio, fin, estado)
        VALUES (
          ${BARBERIA_A}, ${BARBERO_1}, ${CLIENTE_A},
          ${`2026-02-${day}T16:00:00Z`}, ${`2026-02-${day}T17:00:00Z`}, 'confirmada'
        )
        RETURNING pg_backend_pid() AS pid
      `;
    });

    const results = await Promise.all(attempts);
    const pids = results.map((rows) => rows[0].pid);
    expect(new Set(pids).size).toBe(5);
  });
});
