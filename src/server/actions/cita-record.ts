import { and, count, eq, gte } from "drizzle-orm";

import { cita_servicios, citas, clientes } from "../../db/schema";
import type { Database } from "../db";
import type { EffectiveService } from "../queries/catalog";

export type Transaction = Parameters<
  Parameters<Database["transaction"]>[0]
>[0];

export interface CreateCitaRecordInput {
  barberiaId: string;
  barberoId: string;
  clienteNombre: string;
  telefonoE164: string;
  inicio: Date;
  fin: Date;
  origen: "web" | "manual";
  tokenHash?: string | null;
  notas?: string | null;
  totalCentavos: number;
  servicio: { id: string; nombre: string };
  effective: EffectiveService;
  now: Date;
  limiteCitas?: number;
}

export type CreateCitaRecordResult =
  | {
      kind: "ok";
      citaId: string;
      clienteId: string;
      inicio: string;
      fin: string;
      totalCentavos: number;
      barberoId: string;
    }
  | { kind: "limit" };

/**
 * Lógica transaccional compartida por la reserva pública y la cita manual:
 * cliente por teléfono, cita y snapshot del servicio.
 */
export async function createCitaRecord(
  tx: Transaction,
  input: CreateCitaRecordInput
): Promise<CreateCitaRecordResult> {
  const [cliente] = await tx
    .insert(clientes)
    .values({
      barberiaId: input.barberiaId,
      nombre: input.clienteNombre,
      telefonoE164: input.telefonoE164,
    })
    .onConflictDoUpdate({
      target: [clientes.barberiaId, clientes.telefonoE164],
      set: { nombre: input.clienteNombre },
    })
    .returning();

  if (input.limiteCitas !== undefined) {
    const [futureCount] = await tx
      .select({ value: count() })
      .from(citas)
      .where(
        and(
          eq(citas.barberiaId, input.barberiaId),
          eq(citas.clienteId, cliente.id),
          eq(citas.estado, "confirmada"),
          gte(citas.inicio, input.now.toISOString())
        )
      );

    if (futureCount.value >= input.limiteCitas) {
      return { kind: "limit" };
    }
  }

  const [cita] = await tx
    .insert(citas)
    .values({
      barberiaId: input.barberiaId,
      barberoId: input.barberoId,
      clienteId: cliente.id,
      inicio: input.inicio.toISOString(),
      fin: input.fin.toISOString(),
      estado: "confirmada",
      origen: input.origen,
      tokenHash: input.tokenHash ?? null,
      notas: input.notas ?? null,
      totalCentavos: input.totalCentavos,
    })
    .returning();

  await tx.insert(cita_servicios).values({
    citaId: cita.id,
    servicioId: input.servicio.id,
    nombre: input.servicio.nombre,
    duracionMin: input.effective.duracionMin,
    precioCentavos: input.effective.precioCentavos,
  });

  return {
    kind: "ok",
    citaId: cita.id,
    clienteId: cliente.id,
    inicio: new Date(cita.inicio).toISOString(),
    fin: new Date(cita.fin).toISOString(),
    totalCentavos: input.totalCentavos,
    barberoId: input.barberoId,
  };
}
