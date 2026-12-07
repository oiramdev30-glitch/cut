import { z } from "zod";

import {
  getAvailableSlots,
  getAvailableSlotsForBarbers,
  resolverParametrosBarbero,
} from "../../lib/availability";
import type {
  AvailableSlot,
  BarberAvailabilityInput,
} from "../../lib/availability";
import { now as currentTime } from "../../lib/time";
import type { Database } from "../db";
import { dateSchema, uuidSchema } from "../validation";
import { getBarberiaBySlug } from "./barberias";
import {
  getBarberoById,
  getServicio,
  getServicioForBarber,
  listBarberos,
} from "./catalog";
import { getDayData } from "./day";

export interface GetAvailabilityInput {
  slug: string;
  date: string;
  servicioId: string;
  barberoId: string | "any";
  now?: Date;
}

const inputSchema = z.object({
  slug: z.string().min(1, "El slug es obligatorio"),
  date: dateSchema,
  servicioId: uuidSchema,
  barberoId: z.union([uuidSchema, z.literal("any")]),
  now: z.date().optional(),
});

export function getAvailability(
  input: GetAvailabilityInput & { barberoId: "any" },
  database: Database
): Promise<AvailableSlot[]>;
export function getAvailability(
  input: GetAvailabilityInput & { barberoId: string },
  database: Database
): Promise<Date[]>;
export async function getAvailability(
  input: GetAvailabilityInput,
  database: Database
): Promise<Date[] | AvailableSlot[]> {
  const data = inputSchema.parse(input);
  const now = data.now ?? currentTime();

  const barberia = await getBarberiaBySlug(data.slug, database);
  if (!barberia) {
    throw new Error("Barbería no encontrada");
  }

  const servicio = await getServicio(barberia.id, data.servicioId, database);
  if (!servicio) {
    throw new Error("Servicio no encontrado");
  }

  if (data.barberoId === "any") {
    const barberos = await listBarberos(barberia.id, database);
    const inputs: BarberAvailabilityInput[] = [];

    for (const barbero of barberos) {
      const effective = await getServicioForBarber(
        barberia.id,
        barbero.id,
        data.servicioId,
        database
      );
      if (!effective) {
        continue;
      }

      const dayData = await getDayData(
        barberia.id,
        barbero.id,
        data.date,
        database
      );
      if (!dayData) {
        continue;
      }

      const parametros = resolverParametrosBarbero(barberia, barbero);

      inputs.push({
        barberId: barbero.id,
        order: barbero.orden,
        date: data.date,
        timezone: dayData.timezone,
        workingIntervals: dayData.workingIntervals,
        blocks: dayData.blocks,
        appointments: dayData.appointments,
        serviceDurationMin: effective.duracionMin,
        stepMin: parametros.pasoMin,
        bufferMin: parametros.bufferMin,
        minLeadMin: barberia.antelacionMinMin,
        maxAdvanceDays: barberia.anticipacionMaxDias,
        now,
      });
    }

    return getAvailableSlotsForBarbers(inputs);
  }

  const barbero = await getBarberoById(
    barberia.id,
    data.barberoId,
    database
  );
  if (!barbero) {
    throw new Error("Barbero no encontrado");
  }

  const effective = await getServicioForBarber(
    barberia.id,
    barbero.id,
    data.servicioId,
    database
  );
  if (!effective) {
    throw new Error("Servicio no encontrado");
  }

  const dayData = await getDayData(
    barberia.id,
    barbero.id,
    data.date,
    database
  );
  if (!dayData) {
    throw new Error("Barbería no encontrada");
  }

  const parametros = resolverParametrosBarbero(barberia, barbero);

  return getAvailableSlots({
    date: data.date,
    timezone: dayData.timezone,
    workingIntervals: dayData.workingIntervals,
    blocks: dayData.blocks,
    appointments: dayData.appointments,
    serviceDurationMin: effective.duracionMin,
    stepMin: parametros.pasoMin,
    bufferMin: parametros.bufferMin,
    minLeadMin: barberia.antelacionMinMin,
    maxAdvanceDays: barberia.anticipacionMaxDias,
    now,
  });
}
