import { describe, expect, it } from "vitest";

import {
  getAvailableSlots,
  getAvailableSlotsForBarbers,
  pickBarber,
} from "../src/lib/availability";
import type {
  GetAvailableSlotsInput,
  TimeRange,
  WorkingInterval,
} from "../src/lib/availability";
import { localToUtc, utcToLocal } from "../src/lib/time";

const TZ = "America/Mexico_City";
const DATE = "2026-01-15";
const MINUTE_MS = 60_000;

function at(date: string, time: string, timezone = TZ): Date {
  return localToUtc(date, time, timezone);
}

function baseInput(
  overrides: Partial<GetAvailableSlotsInput> = {}
): GetAvailableSlotsInput {
  return {
    date: DATE,
    timezone: TZ,
    workingIntervals: [{ start: "09:00", end: "18:00" }],
    blocks: [],
    appointments: [],
    serviceDurationMin: 30,
    stepMin: 30,
    bufferMin: 0,
    minLeadMin: 0,
    maxAdvanceDays: 30,
    now: at(DATE, "06:00"),
    ...overrides,
  };
}

function localTimes(slots: Date[], timezone = TZ): string[] {
  return slots.map((slot) => utcToLocal(slot, timezone).hora);
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function randomInt(rand: () => number, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const mins = (minutes % 60).toString().padStart(2, "0");
  return `${hours}:${mins}`;
}

function randomIntervals(rand: () => number): WorkingInterval[] {
  const intervals: WorkingInterval[] = [];
  let cursor = randomInt(rand, 7 * 60, 9 * 60);
  const count = randomInt(rand, 0, 2);

  for (let index = 0; index < count; index += 1) {
    const duration = randomInt(rand, 30, 180);
    const start = cursor;
    const end = start + duration;

    if (end > 20 * 60) {
      break;
    }

    intervals.push({ start: minutesToTime(start), end: minutesToTime(end) });
    cursor = end + randomInt(rand, 0, 60);

    if (cursor >= 20 * 60) {
      break;
    }
  }

  return intervals;
}

function randomRange(
  rand: () => number,
  date: string,
  timezone: string
): TimeRange {
  const startMinutes = randomInt(rand, 0, 23 * 60 + 30);
  const duration = randomInt(rand, 1, 180);
  const endMinutes = Math.min(startMinutes + duration, 23 * 60 + 59);

  return {
    start: localToUtc(date, minutesToTime(startMinutes), timezone),
    end: localToUtc(date, minutesToTime(endMinutes), timezone),
  };
}

describe("getAvailableSlots - reglas básicas", () => {
  it("genera slots de 09:00 a 17:30 con paso 30 y servicio 30", () => {
    const slots = getAvailableSlots(baseInput({ minLeadMin: 60 }));

    expect(slots).toHaveLength(18);
    expect(slots[0].toISOString()).toBe(at(DATE, "09:00").toISOString());
    expect(slots[slots.length - 1].toISOString()).toBe(
      at(DATE, "17:30").toISOString()
    );
  });

  it("respeta descansos entre intervalos y no cruza el descanso", () => {
    const workingIntervals = [
      { start: "09:00", end: "14:00" },
      { start: "15:00", end: "19:00" },
    ];

    const slots30 = getAvailableSlots(baseInput({ workingIntervals }));
    const times30 = localTimes(slots30);
    expect(times30).toContain("13:30");
    expect(times30).not.toContain("14:00");
    expect(times30).not.toContain("14:30");
    expect(times30).toContain("15:00");

    const slots60 = getAvailableSlots(
      baseInput({ workingIntervals, serviceDurationMin: 60 })
    );
    const times60 = localTimes(slots60);
    expect(times60).toContain("13:00");
    expect(times60).not.toContain("13:30");
    expect(times60).toContain("15:00");
  });

  it("excluye slots que se traslapan con un bloqueo a mitad del día", () => {
    const slots = getAvailableSlots(
      baseInput({
        blocks: [{ start: at(DATE, "12:00"), end: at(DATE, "13:00") }],
      })
    );
    const times = localTimes(slots);

    expect(times).toContain("11:30");
    expect(times).not.toContain("12:00");
    expect(times).not.toContain("12:30");
    expect(times).toContain("13:00");
  });

  it("devuelve [] con un bloqueo de día completo", () => {
    const slots = getAvailableSlots(
      baseInput({
        blocks: [{ start: at(DATE, "09:00"), end: at(DATE, "18:00") }],
      })
    );

    expect(slots).toEqual([]);
  });

  it("devuelve [] con un bloqueo de toda la barbería", () => {
    const slots = getAvailableSlots(
      baseInput({
        blocks: [{ start: at(DATE, "00:00"), end: at(DATE, "23:59") }],
      })
    );

    expect(slots).toEqual([]);
  });

  it("permite el borde exacto y rechaza traslapes", () => {
    const slots = getAvailableSlots(
      baseInput({
        appointments: [{ start: at(DATE, "09:00"), end: at(DATE, "10:00") }],
      })
    );
    const times = localTimes(slots);

    expect(times).not.toContain("09:00");
    expect(times).not.toContain("09:30");
    expect(times).toContain("10:00");
  });

  it("rechaza un traslape de un minuto", () => {
    const slots = getAvailableSlots(
      baseInput({
        serviceDurationMin: 2,
        stepMin: 1,
        appointments: [{ start: at(DATE, "09:00"), end: at(DATE, "10:00") }],
      })
    );
    const times = localTimes(slots);

    expect(times).not.toContain("09:59");
    expect(times).toContain("10:00");
  });

  it("aplica el buffer al slot posterior y permite que el buffer sobrepase el fin del intervalo", () => {
    const appointment = {
      start: at(DATE, "10:00"),
      end: at(DATE, "10:30"),
    };

    const sinBuffer = getAvailableSlots(
      baseInput({ appointments: [appointment], stepMin: 15 })
    );
    expect(localTimes(sinBuffer)).toContain("09:30");

    const conBuffer = getAvailableSlots(
      baseInput({
        appointments: [appointment],
        stepMin: 15,
        bufferMin: 15,
      })
    );
    const conBufferTimes = localTimes(conBuffer);
    expect(conBufferTimes).not.toContain("09:30");
    expect(conBufferTimes).toContain("09:15");
    expect(conBufferTimes).toContain("10:30");

    const bufferSobrepasa = getAvailableSlots(
      baseInput({
        workingIntervals: [{ start: "09:00", end: "10:00" }],
        stepMin: 15,
        bufferMin: 30,
      })
    );
    const bufferTimes = localTimes(bufferSobrepasa);
    expect(bufferTimes).toContain("09:30");
    expect(bufferTimes).not.toContain("09:45");
  });

  it("devuelve [] si el servicio no cabe en ningún intervalo", () => {
    const slots = getAvailableSlots(
      baseInput({
        workingIntervals: [{ start: "09:00", end: "10:00" }],
        serviceDurationMin: 90,
      })
    );

    expect(slots).toEqual([]);
  });

  it("respeta la antelación mínima", () => {
    const now = at(DATE, "10:00");
    const slots = getAvailableSlots(baseInput({ now, minLeadMin: 60 }));
    const times = localTimes(slots);

    expect(times).not.toContain("10:30");
    expect(times).toContain("11:00");
    expect(
      slots.every((slot) => slot.getTime() >= now.getTime() + 60 * MINUTE_MS)
    ).toBe(true);
  });

  it("no devuelve slots pasados de hoy", () => {
    const now = at(DATE, "10:01");
    const slots = getAvailableSlots(baseInput({ now, minLeadMin: 0 }));
    const times = localTimes(slots);

    expect(times).not.toContain("09:00");
    expect(times).not.toContain("10:00");
    expect(times).toContain("10:30");
  });

  it("devuelve [] para una fecha pasada", () => {
    const slots = getAvailableSlots(baseInput({ date: "2026-01-14" }));

    expect(slots).toEqual([]);
  });

  it("respeta la anticipación máxima", () => {
    const now = at(DATE, "06:00");
    const lastAllowed = getAvailableSlots(
      baseInput({ date: "2026-02-14", now })
    );
    const beyond = getAvailableSlots(baseInput({ date: "2026-02-15", now }));

    expect(lastAllowed.length).toBeGreaterThan(0);
    expect(beyond).toEqual([]);
  });

  it("devuelve [] si no hay horarios de trabajo", () => {
    const slots = getAvailableSlots(baseInput({ workingIntervals: [] }));

    expect(slots).toEqual([]);
  });
});

describe("getAvailableSlots - zonas horarias", () => {
  it("America/Mexico_City es UTC-6 en enero y julio", () => {
    const enero = getAvailableSlots(
      baseInput({
        date: "2026-01-15",
        now: at("2026-01-15", "06:00"),
      })
    );
    expect(enero[0].toISOString()).toBe("2026-01-15T15:00:00.000Z");

    const julio = getAvailableSlots(
      baseInput({
        date: "2026-07-15",
        now: at("2026-07-15", "06:00"),
      })
    );
    expect(julio[0].toISOString()).toBe("2026-07-15T15:00:00.000Z");
  });

  it("America/New_York no se rompe con el cambio de horario de marzo 2026", () => {
    const date = "2026-03-08";
    const slots = getAvailableSlots(
      baseInput({
        date,
        timezone: "America/New_York",
        workingIntervals: [{ start: "09:00", end: "17:00" }],
        serviceDurationMin: 60,
        stepMin: 60,
        minLeadMin: 0,
        now: at(date, "00:00", "America/New_York"),
      })
    );

    expect(slots[0].toISOString()).toBe("2026-03-08T13:00:00.000Z");
    expect(slots[slots.length - 1].toISOString()).toBe(
      "2026-03-08T20:00:00.000Z"
    );
  });
});

describe("getAvailableSlots - validación e inmutabilidad", () => {
  it("lanza error para entradas inválidas", () => {
    expect(() =>
      getAvailableSlots(baseInput({ serviceDurationMin: 0 }))
    ).toThrow();
    expect(() => getAvailableSlots(baseInput({ stepMin: 0 }))).toThrow();
    expect(() => getAvailableSlots(baseInput({ bufferMin: -1 }))).toThrow();
    expect(() =>
      getAvailableSlots(baseInput({ date: "2026-02-30" }))
    ).toThrow();
    expect(() =>
      getAvailableSlots(baseInput({ timezone: "Nope/Invalid" }))
    ).toThrow();
    expect(() =>
      getAvailableSlots(
        baseInput({
          workingIntervals: [{ start: "10:00", end: "09:00" }],
        })
      )
    ).toThrow();
    expect(() =>
      getAvailableSlots(
        baseInput({
          workingIntervals: [{ start: "9:00", end: "10:00" }],
        })
      )
    ).toThrow();
  });

  it("no muta la entrada", () => {
    const input = baseInput({
      workingIntervals: [
        { start: "09:00", end: "14:00" },
        { start: "15:00", end: "19:00" },
      ],
      blocks: [{ start: at(DATE, "12:00"), end: at(DATE, "13:00") }],
      appointments: [{ start: at(DATE, "09:00"), end: at(DATE, "10:00") }],
    });
    const snapshot = structuredClone(input);

    getAvailableSlots(input);

    expect(input).toEqual(snapshot);
  });
});

describe("cualquier barbero", () => {
  it("une slots y ordena barberIds por order", () => {
    const common = {
      date: DATE,
      timezone: TZ,
      workingIntervals: [{ start: "09:00", end: "12:00" }],
      blocks: [],
      serviceDurationMin: 30,
      stepMin: 30,
      bufferMin: 0,
      minLeadMin: 0,
      maxAdvanceDays: 30,
      now: at(DATE, "06:00"),
    };
    const inputs = [
      {
        ...common,
        barberId: "barber-a",
        order: 2,
        appointments: [{ start: at(DATE, "09:00"), end: at(DATE, "10:00") }],
      },
      {
        ...common,
        barberId: "barber-b",
        order: 1,
        appointments: [],
      },
    ];

    const slots = getAvailableSlotsForBarbers(inputs);
    const at09 = slots.find(
      (slot) => slot.start.getTime() === at(DATE, "09:00").getTime()
    );
    const at10 = slots.find(
      (slot) => slot.start.getTime() === at(DATE, "10:00").getTime()
    );

    expect(at09?.barberIds).toEqual(["barber-b"]);
    expect(at10?.barberIds).toEqual(["barber-b", "barber-a"]);
    expect(slots.map((slot) => slot.start.getTime())).toEqual(
      [...slots.map((slot) => slot.start.getTime())].sort((a, b) => a - b)
    );
  });

  it("pickBarber elige al de menos citas y desempata por order", () => {
    expect(
      pickBarber(
        [
          { barberId: "barber-a", order: 2 },
          { barberId: "barber-b", order: 1 },
        ],
        { "barber-a": 2, "barber-b": 5 }
      )
    ).toBe("barber-a");
    expect(
      pickBarber(
        [
          { barberId: "barber-a", order: 2 },
          { barberId: "barber-b", order: 1 },
        ],
        { "barber-a": 3, "barber-b": 3 }
      )
    ).toBe("barber-b");
    expect(pickBarber([], {})).toBeNull();
  });
});

describe("propiedad aleatoria", () => {
  it("200 escenarios: ningún slot se traslapa y todos caben en un intervalo", () => {
    const rand = mulberry32(20260115);
    let totalSlots = 0;

    for (let scenario = 0; scenario < 200; scenario += 1) {
      const timezone =
        rand() < 0.5 ? "America/Mexico_City" : "America/New_York";
      const day = randomInt(rand, 1, 31);
      const date = `2026-01-${String(day).padStart(2, "0")}`;
      const now = localToUtc(date, "06:00", timezone);

      const input: GetAvailableSlotsInput = {
        date,
        timezone,
        workingIntervals: randomIntervals(rand),
        blocks: Array.from({ length: randomInt(rand, 0, 3) }, () =>
          randomRange(rand, date, timezone)
        ),
        appointments: Array.from({ length: randomInt(rand, 0, 3) }, () =>
          randomRange(rand, date, timezone)
        ),
        serviceDurationMin: randomInt(rand, 5, 120),
        stepMin: randomInt(rand, 5, 30),
        bufferMin: randomInt(rand, 0, 30),
        minLeadMin: randomInt(rand, 0, 120),
        maxAdvanceDays: 30,
        now,
      };

      const slots = getAvailableSlots(input);
      totalSlots += slots.length;

      const serviceMs = input.serviceDurationMin * MINUTE_MS;
      const bufferMs = (input.bufferMin ?? 0) * MINUTE_MS;
      const minLeadMs = (input.minLeadMin ?? 60) * MINUTE_MS;

      for (const slot of slots) {
        const startMs = slot.getTime();
        const occupiedEndMs = startMs + serviceMs + bufferMs;

        for (const block of input.blocks) {
          expect(
            startMs < block.end.getTime() &&
              block.start.getTime() < occupiedEndMs
          ).toBe(false);
        }

        for (const appointment of input.appointments) {
          expect(
            startMs < appointment.end.getTime() &&
              appointment.start.getTime() < occupiedEndMs
          ).toBe(false);
        }

        const fitsInWorkingInterval = input.workingIntervals.some(
          (interval) => {
            const intervalStartMs = localToUtc(
              date,
              interval.start,
              timezone
            ).getTime();
            const intervalEndMs = localToUtc(
              date,
              interval.end,
              timezone
            ).getTime();
            return (
              startMs >= intervalStartMs &&
              startMs + serviceMs <= intervalEndMs
            );
          }
        );
        expect(fitsInWorkingInterval).toBe(true);

        expect(startMs).toBeGreaterThanOrEqual(now.getTime() + minLeadMs);
      }

      const times = slots.map((slot) => slot.getTime());
      expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
    }

    expect(totalSlots).toBeGreaterThan(0);
  });
});
