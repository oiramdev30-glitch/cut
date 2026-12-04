/**
 * Pruebas unitarias para normalizeMxPhone y utilidades de zona horaria.
 */

import { describe, it, expect } from "vitest";
import { normalizeMxPhone } from "../src/lib/phone";
import { localToUtc, utcToLocal } from "../src/lib/time";

describe("normalizeMxPhone", () => {
  it("formato '33 1234 5678' debe devolver +523312345678", () => {
    const result = normalizeMxPhone("33 1234 5678");
    expect(result).toBe("+523312345678");
  });

  it("formato '(33) 1234-5678' debe devolver +523312345678", () => {
    const result = normalizeMxPhone("(33) 1234-5678");
    expect(result).toBe("+523312345678");
  });

  it("formato '+52 33 1234 5678' debe devolver +523312345678", () => {
    const result = normalizeMxPhone("+52 33 1234 5678");
    expect(result).toBe("+523312345678");
  });

  it("formato '+521 33 1234 5678' debe devolver +523312345678", () => {
    const result = normalizeMxPhone("+521 33 1234 5678");
    expect(result).toBe("+523312345678");
  });

  it("formato '0443312345678' debe devolver +523312345678", () => {
    const result = normalizeMxPhone("0443312345678");
    expect(result).toBe("+523312345678");
  });

  it("debe devolver null para número inválido", () => {
    const result = normalizeMxPhone("1234");
    expect(result).toBeNull();
  });

  it("debe devolver null para cadena vacía", () => {
    const result = normalizeMxPhone("");
    expect(result).toBeNull();
  });

  it("caso de medianoche en zona horaria local", () => {
    const result = normalizeMxPhone("+52 55 5678 1234");
    expect(result).not.toBeNull();
    if (result) {
      expect(result).toBe("+525556781234");
    }
  });

  it("formato '55 1234 5678' debe devolver +525512345678", () => {
    expect(normalizeMxPhone("55 1234 5678")).toBe("+525512345678");
  });

  it("formato '(55) 1234-5678' debe devolver +525512345678", () => {
    expect(normalizeMxPhone("(55) 1234-5678")).toBe("+525512345678");
  });

  it("debe devolver null para una cadena con letras", () => {
    expect(normalizeMxPhone("abcdefghij")).toBeNull();
  });

  it("debe devolver null para longitud incorrecta", () => {
    expect(normalizeMxPhone("33 1234 567")).toBeNull();
  });

  it("debe devolver null para letras mezcladas con dígitos", () => {
    expect(normalizeMxPhone("33 1234 ABCD")).toBeNull();
  });
});

describe("zona horaria con datos IANA", () => {
  it("America/Mexico_City es UTC-6 en enero 2026", () => {
    const utc = localToUtc("2026-01-15", "12:00", "America/Mexico_City");
    expect(utc.toISOString()).toBe("2026-01-15T18:00:00.000Z");
  });

  it("America/Mexico_City es UTC-6 en julio 2026", () => {
    const utc = localToUtc("2026-07-15", "12:00", "America/Mexico_City");
    expect(utc.toISOString()).toBe("2026-07-15T18:00:00.000Z");
  });

  it("23:30 local es 05:30 UTC del día siguiente", () => {
    const utc = localToUtc("2026-01-15", "23:30", "America/Mexico_City");
    expect(utc.toISOString()).toBe("2026-01-16T05:30:00.000Z");
  });

  it("00:30 local en America/Mexico_City es 06:30 UTC del mismo día", () => {
    const utc = localToUtc("2026-01-15", "00:30", "America/Mexico_City");
    expect(utc.toISOString()).toBe("2026-01-15T06:30:00.000Z");
  });

  it("18:30 local en America/Mexico_City es 00:30 UTC del día siguiente", () => {
    const utc = localToUtc("2026-01-15", "18:30", "America/Mexico_City");
    expect(utc.toISOString()).toBe("2026-01-16T00:30:00.000Z");
  });

  it("00:30 local en una zona UTC+ cae en el día anterior en UTC", () => {
    const utc = localToUtc("2026-01-15", "00:30", "Europe/Madrid");
    expect(utc.toISOString()).toBe("2026-01-14T23:30:00.000Z");
  });

  it("utcToLocal devuelve la fecha y hora local en la zona indicada", () => {
    const local = utcToLocal(
      new Date("2026-01-16T05:30:00.000Z"),
      "America/Mexico_City"
    );
    expect(local).toEqual({ fecha: "2026-01-15", hora: "23:30" });
  });

  it("America/New_York maneja DST en marzo 2026", () => {
    const antes = localToUtc("2026-03-08", "01:30", "America/New_York");
    const despues = localToUtc("2026-03-08", "03:30", "America/New_York");
    expect(antes.toISOString()).toBe("2026-03-08T06:30:00.000Z");
    expect(despues.toISOString()).toBe("2026-03-08T07:30:00.000Z");
  });

  it("America/New_York maneja DST en noviembre 2026", () => {
    const antes = localToUtc("2026-11-01", "01:30", "America/New_York");
    const despues = localToUtc("2026-11-01", "03:30", "America/New_York");
    expect(antes.toISOString()).toBe("2026-11-01T05:30:00.000Z");
    expect(despues.toISOString()).toBe("2026-11-01T08:30:00.000Z");
  });
});
