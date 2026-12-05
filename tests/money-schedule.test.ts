import { describe, expect, it } from "vitest";

import {
  centavosToPesosInput,
  parsePesosToCentavos,
} from "../src/lib/money";
import { minutosAHora, parseHora, validarIntervalos } from "../src/lib/schedule";

describe("parsePesosToCentavos", () => {
  it.each([
    ["150", 15000],
    ["150.5", 15050],
    ["150.50", 15050],
    ["0", 0],
    [" 99.99 ", 9999],
  ])("convierte %s a %i centavos", (input, expected) => {
    expect(parsePesosToCentavos(input)).toBe(expected);
  });

  it.each(["-1", "150.555", "abc", "", "1,000", "1.2.3", "$150"])(
    "rechaza %s",
    (input) => {
      expect(parsePesosToCentavos(input)).toBeNull();
    }
  );

  it("formatea centavos para edición", () => {
    expect(centavosToPesosInput(15000)).toBe("150");
    expect(centavosToPesosInput(15050)).toBe("150.50");
    expect(centavosToPesosInput(0)).toBe("0");
  });
});

describe("horarios", () => {
  it("parsea y formatea horas", () => {
    expect(parseHora("00:00")).toBe(0);
    expect(parseHora("09:30")).toBe(570);
    expect(parseHora("23:59")).toBe(1439);
    expect(parseHora("24:00")).toBeNull();
    expect(parseHora("9:00")).toBeNull();
    expect(minutosAHora(570)).toBe("09:30");
  });

  it("ordena intervalos válidos", () => {
    const result = validarIntervalos(
      [
        { inicio: "14:00", fin: "18:00" },
        { inicio: "09:00", fin: "12:00" },
      ],
      30
    );

    expect(result).toEqual({
      ok: true,
      intervalos: [
        { inicio: "09:00", fin: "12:00" },
        { inicio: "14:00", fin: "18:00" },
      ],
    });
  });

  it("permite intervalos adyacentes pero no traslapados", () => {
    expect(
      validarIntervalos(
        [
          { inicio: "09:00", fin: "12:00" },
          { inicio: "12:00", fin: "14:00" },
        ],
        30
      ).ok
    ).toBe(true);

    expect(
      validarIntervalos(
        [
          { inicio: "09:00", fin: "12:00" },
          { inicio: "11:30", fin: "14:00" },
        ],
        30
      )
    ).toEqual({ ok: false, code: "TRASLAPE" });
  });

  it("rechaza formato, rango y alineación inválidos", () => {
    expect(
      validarIntervalos([{ inicio: "9:00", fin: "10:00" }], 30)
    ).toEqual({ ok: false, code: "HORA_INVALIDA" });

    expect(
      validarIntervalos([{ inicio: "10:00", fin: "10:00" }], 30)
    ).toEqual({ ok: false, code: "INTERVALO_INVALIDO" });

    expect(
      validarIntervalos([{ inicio: "09:15", fin: "10:00" }], 30)
    ).toEqual({ ok: false, code: "NO_ALINEADO" });
  });

  it("acepta una lista vacía como día sin atención", () => {
    expect(validarIntervalos([], 15)).toEqual({ ok: true, intervalos: [] });
  });
});
