import { describe, expect, it } from "vitest";

import {
  buildDateStrip,
  formatLocalDateTime,
} from "../src/lib/booking-dates";
import {
  bookingErrorMessage,
  cancelErrorMessage,
} from "../src/lib/booking-errors";
import { citaEstadoLabel } from "../src/lib/cita-status";
import { formatMxn } from "../src/lib/format";
import { isHoneypotFilled } from "../src/lib/honeypot";
import { buildWhatsAppHref } from "../src/lib/whatsapp";

describe("formatMxn", () => {
  it("formatea pesos completos sin decimales", () => {
    expect(formatMxn(15000)).toBe("$150");
    expect(formatMxn(0)).toBe("$0");
  });

  it("formatea centavos con dos decimales", () => {
    expect(formatMxn(15050)).toBe("$150.50");
  });

  it("regresa cero para valores no finitos", () => {
    expect(formatMxn(Number.NaN)).toBe("$0");
  });
});

describe("buildDateStrip", () => {
  it("incluye hoy y los días siguientes desde la fecha local", () => {
    const strip = buildDateStrip("2026-01-15", 3);

    expect(strip).toHaveLength(3);
    expect(strip.map((item) => item.value)).toEqual([
      "2026-01-15",
      "2026-01-16",
      "2026-01-17",
    ]);
    expect(strip[0]?.label).toBe("jue 15 ene");
  });

  it("regresa una lista vacía si no hay días", () => {
    expect(buildDateStrip("2026-01-15", 0)).toEqual([]);
  });
});

describe("formatLocalDateTime", () => {
  it("convierte un instante UTC a la zona de la barbería", () => {
    const local = formatLocalDateTime(
      "2026-01-15T15:00:00.000Z",
      "America/Mexico_City"
    );

    expect(local.fecha).toBe("2026-01-15");
    expect(local.hora).toBe("09:00");
    expect(local.label).toBe("jueves, 15 de enero de 2026 a las 09:00");
  });
});

describe("isHoneypotFilled", () => {
  it("detecta contenido en el campo trampa", () => {
    expect(isHoneypotFilled("bot")).toBe(true);
    expect(isHoneypotFilled("   ")).toBe(false);
    expect(isHoneypotFilled(undefined)).toBe(false);
    expect(isHoneypotFilled(null)).toBe(false);
  });
});

describe("buildWhatsAppHref", () => {
  it("limpia el teléfono y codifica el mensaje", () => {
    expect(
      buildWhatsAppHref("+52 33 1234 5678", "Hola mundo")
    ).toBe("https://wa.me/523312345678?text=Hola%20mundo");
  });

  it("regresa null sin teléfono", () => {
    expect(buildWhatsAppHref(null, "Hola")).toBeNull();
    expect(buildWhatsAppHref("", "Hola")).toBeNull();
  });
});

describe("citaEstadoLabel", () => {
  it("traduce los estados conocidos", () => {
    expect(citaEstadoLabel("confirmada")).toBe("Confirmada");
    expect(citaEstadoLabel("cancelada_cliente")).toBe("Cancelada por ti");
    expect(citaEstadoLabel("cancelada_negocio")).toBe(
      "Cancelada por la barbería"
    );
    expect(citaEstadoLabel("completada")).toBe("Completada");
    expect(citaEstadoLabel(null)).toBe("Sin estado");
  });
});

describe("mensajes de error", () => {
  it("explica cuando el horario se acaba de tomar", () => {
    expect(bookingErrorMessage("SLOT_TOMADO")).toContain("reservado");
  });

  it("indica contactar por WhatsApp fuera de plazo", () => {
    expect(cancelErrorMessage("FUERA_DE_PLAZO")).toContain("WhatsApp");
  });
});
