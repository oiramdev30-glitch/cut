import { describe, expect, it } from "vitest";

import {
  esFechaEnRango,
  esFechaValida,
  fechaTextoAFechaUtc,
  fechaUtcATexto,
  generarHorasPorPaso,
  hoyEnZonaHoraria,
  rangoFechas,
} from "@/lib/pickers";

describe("esFechaValida", () => {
  it("acepta una fecha de calendario real", () => {
    expect(esFechaValida("2026-12-22")).toBe(true);
    expect(esFechaValida("2024-02-29")).toBe(true);
  });

  it("rechaza formato incorrecto y fechas inexistentes", () => {
    expect(esFechaValida("22/12/2026")).toBe(false);
    expect(esFechaValida("2026-2-9")).toBe(false);
    expect(esFechaValida("2026-02-30")).toBe(false);
    expect(esFechaValida("2026-13-01")).toBe(false);
    expect(esFechaValida("")).toBe(false);
  });
});

describe("conversión texto <-> fecha UTC al mediodía", () => {
  it("es ida y vuelta sin cambio de día", () => {
    for (const fecha of ["2026-01-01", "2026-12-22", "2024-02-29"]) {
      expect(fechaUtcATexto(fechaTextoAFechaUtc(fecha))).toBe(fecha);
    }
  });

  it("usa mediodía UTC, no medianoche local", () => {
    expect(fechaTextoAFechaUtc("2026-12-22").toISOString()).toBe(
      "2026-12-22T12:00:00.000Z",
    );
  });
});

describe("hoyEnZonaHoraria", () => {
  // 2026-01-15T02:00Z todavía es 14 en Ciudad de México (UTC-6) y ya es 15
  // en Auckland (UTC+13). "Hoy" depende de la zona, no del navegador.
  const instante = new Date("2026-01-15T02:00:00.000Z");

  it("calcula hoy en la zona de la barbería", () => {
    expect(hoyEnZonaHoraria(instante, "America/Mexico_City")).toBe("2026-01-14");
    expect(hoyEnZonaHoraria(instante, "Pacific/Auckland")).toBe("2026-01-15");
    expect(hoyEnZonaHoraria(instante, "UTC")).toBe("2026-01-15");
  });

  it("respeta el cambio de horario de verano", () => {
    // 2026-03-08T07:30Z: en Nueva York ya rige EDT (UTC-4) tras el salto.
    const cambio = new Date("2026-03-08T07:30:00.000Z");
    expect(hoyEnZonaHoraria(cambio, "America/New_York")).toBe("2026-03-08");
  });
});

describe("rangoFechas", () => {
  it("genera la lista inclusiva día a día, cruzando mes y año bisiesto", () => {
    expect(rangoFechas("2024-02-27", "2024-03-01")).toEqual([
      "2024-02-27",
      "2024-02-28",
      "2024-02-29",
      "2024-03-01",
    ]);
    expect(rangoFechas("2026-12-31", "2027-01-02")).toEqual([
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("devuelve un solo día cuando desde = hasta", () => {
    expect(rangoFechas("2026-12-22", "2026-12-22")).toEqual(["2026-12-22"]);
  });

  it("devuelve [] con rango invertido o extremos inválidos", () => {
    expect(rangoFechas("2026-12-22", "2026-12-01")).toEqual([]);
    expect(rangoFechas("2026-02-30", "2026-03-01")).toEqual([]);
    expect(rangoFechas("2026-03-01", "")).toEqual([]);
  });
});

describe("esFechaEnRango", () => {
  it("aplica límites inclusivos y permite extremos abiertos", () => {
    expect(esFechaEnRango("2026-12-22", "2026-12-01", "2026-12-31")).toBe(true);
    expect(esFechaEnRango("2026-12-01", "2026-12-01", "2026-12-31")).toBe(true);
    expect(esFechaEnRango("2026-12-31", "2026-12-01", "2026-12-31")).toBe(true);
    expect(esFechaEnRango("2026-11-30", "2026-12-01", undefined)).toBe(false);
    expect(esFechaEnRango("2027-01-01", undefined, "2026-12-31")).toBe(false);
    expect(esFechaEnRango("2026-12-22")).toBe(true);
    expect(esFechaEnRango("basura", "2026-12-01", "2026-12-31")).toBe(false);
  });
});

describe("generarHorasPorPaso", () => {
  it("genera la rejilla de 30 minutos del día completo", () => {
    const horas = generarHorasPorPaso(30);
    expect(horas).toHaveLength(48);
    expect(horas[0]).toBe("00:00");
    expect(horas[1]).toBe("00:30");
    expect(horas[47]).toBe("23:30");
  });

  it("genera la rejilla de 15 minutos", () => {
    const horas = generarHorasPorPaso(15);
    expect(horas).toHaveLength(96);
    expect(horas[36]).toBe("09:00");
  });

  it("respeta el rango inclusivo [desde, hasta]", () => {
    expect(generarHorasPorPaso(60, { desde: "09:00", hasta: "12:00" })).toEqual([
      "09:00",
      "10:00",
      "11:00",
      "12:00",
    ]);
    // Los límites no alineados no se incluyen: solo caen los múltiplos
    // del paso que quedan dentro del rango.
    expect(generarHorasPorPaso(30, { desde: "09:10", hasta: "10:20" })).toEqual([
      "09:30",
      "10:00",
    ]);
  });

  it("devuelve [] con paso inválido o rango imposible", () => {
    expect(generarHorasPorPaso(0)).toEqual([]);
    expect(generarHorasPorPaso(-15)).toEqual([]);
    expect(generarHorasPorPaso(15.5)).toEqual([]);
    expect(generarHorasPorPaso(2000)).toEqual([]);
    expect(generarHorasPorPaso(15, { desde: "12:00", hasta: "09:00" })).toEqual([]);
    expect(generarHorasPorPaso(15, { desde: "xx" })).toEqual([]);
  });
});
