import { getAvailableSlots } from "./availability";
import type { AvailableSlot, BarberAvailabilityInput } from "./types";

/**
 * Une los slots disponibles de varios barberos.
 *
 * En cada slot, `barberIds` viene ordenado por `order` (y por id como
 * desempate estable). No muta los inputs.
 */
export function getAvailableSlotsForBarbers(
  inputs: BarberAvailabilityInput[]
): AvailableSlot[] {
  const byStart = new Map<
    number,
    { start: Date; barbers: Map<string, number> }
  >();

  for (const input of inputs) {
    const { barberId, order, ...availabilityInput } = input;
    const slots = getAvailableSlots(availabilityInput);

    for (const start of slots) {
      const key = start.getTime();
      let entry = byStart.get(key);
      if (!entry) {
        entry = { start, barbers: new Map<string, number>() };
        byStart.set(key, entry);
      }

      const previousOrder = entry.barbers.get(barberId);
      if (previousOrder === undefined || order < previousOrder) {
        entry.barbers.set(barberId, order);
      }
    }
  }

  return [...byStart.values()]
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .map((entry) => ({
      start: entry.start,
      barberIds: [...entry.barbers.entries()]
        .sort(
          ([idA, orderA], [idB, orderB]) =>
            orderA - orderB || idA.localeCompare(idB)
        )
        .map(([id]) => id),
    }));
}

/**
 * Elige el barbero con menos citas ese día.
 *
 * Ordena internamente por `order` (y por id como desempate estable), sin
 * asumir el orden de entrada. En empate de citas gana el menor `order`.
 * Devuelve null si no hay barberos.
 */
export function pickBarber(
  barbers: { barberId: string; order: number }[],
  appointmentCountsByBarber: Record<string, number>
): string | null {
  if (barbers.length === 0) {
    return null;
  }

  const sorted = [...barbers].sort(
    (a, b) => a.order - b.order || a.barberId.localeCompare(b.barberId)
  );
  let selected = sorted[0].barberId;
  let selectedCount = appointmentCountsByBarber[selected] ?? 0;

  for (let index = 1; index < sorted.length; index += 1) {
    const barberId = sorted[index].barberId;
    const count = appointmentCountsByBarber[barberId] ?? 0;

    if (count < selectedCount) {
      selected = barberId;
      selectedCount = count;
    }
  }

  return selected;
}
