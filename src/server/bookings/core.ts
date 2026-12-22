import { and, count, eq, gte } from "drizzle-orm";

import {
  cita_servicios,
  citas,
  clientes,
  lealtad_tarjetas_acceso,
} from "../../db/schema";
import type { Database } from "../db";
import type { EffectiveService } from "../queries/catalog";
import { getLealtadConfigActiva } from "../queries/lealtad";
import { generateToken, hashToken } from "../tokens";

export interface CreateBookingRecordInput {
  barberiaId: string;
  barberoId: string;
  clienteNombre: string;
  telefonoE164: string;
  inicio: Date;
  duracionMin: number;
  bufferMin: number;
  origen: "web" | "manual";
  tokenHash?: string | null;
  notas?: string | null;
  effective: EffectiveService;
  now: Date;
  limiteCitas?: number;
}

export type CreateBookingRecordResult =
  | {
      ok: true;
      citaId: string;
      clienteId: string;
      inicio: string;
      fin: string;
      totalCentavos: number;
      barberoId: string;
      /** Token privado de la tarjeta de lealtad si el módulo está activo. */
      tarjetaToken: string | null;
    }
  | { ok: false; code: "LIMITE_CITAS" | "SLOT_TOMADO" | "ERROR_INTERNO" };

/**
 * Calcula el fin de una cita a partir del inicio y la duración efectiva más el
 * buffer de la barbería. Es la única fuente para la regla `fin = inicio +
 * duración + buffer`.
 */
export function calcularFin(
  inicio: Date,
  duracionMin: number,
  bufferMin = 0
): Date {
  return new Date(
    inicio.getTime() + (duracionMin + bufferMin) * 60_000
  );
}

function getRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  return value as Record<string, unknown>;
}

/**
 * Detecta la violación de la constraint `citas_sin_traslape` (23P01) en el
 * error de postgres-js, ya sea en el error o en su `cause`.
 */
export function isSlotTakenError(error: unknown): boolean {
  const cause = getRecord(error)?.cause;

  return [error, cause].some((candidate) => {
    const record = getRecord(candidate);
    return (
      record?.code === "23P01" &&
      record.constraint_name === "citas_sin_traslape"
    );
  });
}

/**
 * Creación transaccional compartida por la reserva pública y la cita manual:
 * upsert del cliente por teléfono, cálculo del fin, total, inserción de la
 * cita y snapshot del servicio. Traduce el traslape de la constraint a
 * `SLOT_TOMADO`. Las reglas propias de cada flujo (token, límite, horario,
 * validación de slot) quedan fuera del núcleo.
 */
export async function createBookingRecord(
  database: Database,
  input: CreateBookingRecordInput
): Promise<CreateBookingRecordResult> {
  const fin = calcularFin(input.inicio, input.duracionMin, input.bufferMin);
  const totalCentavos = input.effective.precioCentavos;

  // La puerta se lee antes de la transacción: si el módulo no está
  // disponible (incluso antes de aplicar su migración), reservar no se
  // afecta y simplemente no nace tarjeta para esta cita.
  const lealtadActiva = await getLealtadConfigActiva(
    input.barberiaId,
    database,
  ).catch(() => null);

  try {
    return await database.transaction(async (tx) => {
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
          return { ok: false, code: "LIMITE_CITAS" } as const;
        }
      }

      const [cita] = await tx
        .insert(citas)
        .values({
          barberiaId: input.barberiaId,
          barberoId: input.barberoId,
          clienteId: cliente.id,
          inicio: input.inicio.toISOString(),
          fin: fin.toISOString(),
          estado: "confirmada",
          origen: input.origen,
          tokenHash: input.tokenHash ?? null,
          notas: input.notas ?? null,
          totalCentavos,
        })
        .returning();

      await tx.insert(cita_servicios).values({
        citaId: cita.id,
        servicioId: input.effective.servicio.id,
        nombre: input.effective.servicio.nombre,
        duracionMin: input.effective.duracionMin,
        precioCentavos: totalCentavos,
      });

      // Con lealtad activa, la tarjeta del cliente nace con su enlace
      // privado (token aleatorio; en BD solo el hash). Cada reserva rota
      // el enlace y devuelve el texto claro una sola vez al llamador.
      let tarjetaToken: string | null = null;
      if (lealtadActiva) {
        tarjetaToken = generateToken();
        const tokenHash = hashToken(tarjetaToken);
        await tx
          .insert(lealtad_tarjetas_acceso)
          .values({
            barberiaId: input.barberiaId,
            clienteId: cliente.id,
            tokenHash,
          })
          .onConflictDoUpdate({
            target: [
              lealtad_tarjetas_acceso.barberiaId,
              lealtad_tarjetas_acceso.clienteId,
            ],
            set: {
              tokenHash,
              updatedAt: new Date().toISOString(),
            },
          });
      }

      return {
        ok: true,
        citaId: cita.id,
        clienteId: cliente.id,
        inicio: new Date(cita.inicio).toISOString(),
        fin: new Date(cita.fin).toISOString(),
        totalCentavos,
        barberoId: input.barberoId,
        tarjetaToken,
      } as const;
    });
  } catch (error) {
    if (isSlotTakenError(error)) {
      return { ok: false, code: "SLOT_TOMADO" };
    }
    return { ok: false, code: "ERROR_INTERNO" };
  }
}
