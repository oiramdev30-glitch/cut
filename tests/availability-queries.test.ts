import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import * as schema from "../src/db/schema";
import { getAvailability } from "../src/server/queries/availability";
import {
  BARBERO_A1,
  DATE,
  NOW,
  SERVICIO_CORTE_A,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import { getTestDatabaseUrl } from "./helpers/test-database-url";
import { truncateAll } from "./helpers/test-db";

const queries: string[] = [];
const client = postgres(getTestDatabaseUrl(), {
  max: 2,
  debug: (_connection, query) => {
    queries.push(query);
  },
});
const countingDb = drizzle(client, { schema });

function countFrom(table: string): number {
  return queries.filter((query) =>
    query.toLowerCase().includes(`from "${table}"`)
  ).length;
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
  queries.length = 0;
});

afterAll(async () => {
  await client.end();
});

describe("conteo de consultas de disponibilidad", () => {
  it("un barbero concreto hace siete consultas sin repetir catálogo", async () => {
    const slots = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_CORTE_A,
        barberoId: BARBERO_A1,
        now: NOW,
      },
      countingDb
    );

    expect(slots.length).toBeGreaterThan(0);
    expect(queries).toHaveLength(7);
    expect(countFrom("barberias")).toBe(1);
    expect(countFrom("servicios")).toBe(1);
    expect(countFrom("barberos")).toBe(1);
  });

  it("'any' con dos barberos también hace siete consultas", async () => {
    const slots = await getAvailability(
      {
        slug: "barberia-a",
        date: DATE,
        servicioId: SERVICIO_CORTE_A,
        barberoId: "any",
        now: NOW,
      },
      countingDb
    );

    expect(slots.length).toBeGreaterThan(0);
    expect(queries).toHaveLength(7);
    expect(countFrom("barberias")).toBe(1);
    expect(countFrom("servicios")).toBe(1);
    expect(countFrom("barberos")).toBe(1);
  });
});
