import { describe, expect, it } from "vitest";

import {
  calcularTotalConPremio,
  primerNombreCliente,
  progresoLealtad,
  textoPremioLealtad,
  validarConfigLealtad,
  type ConfigLealtadValidable,
} from "@/lib/lealtad";

const CONFIG_BASE: ConfigLealtadValidable = {
  activa: true,
  metaCortes: 10,
  premioTipo: "descuento_porcentaje",
  premioServicioId: null,
  premioPorcentaje: 20,
  premioTexto: null,
  serviciosCuentan: "todos",
  serviciosIds: [],
  colorTarjeta: "#2563eb",
  iconoSello: "tijeras",
};

describe("progresoLealtad", () => {
  it("listo cuando los sellos alcanzan la meta y conserva los extra", () => {
    expect(progresoLealtad(7, 5)).toEqual({
      sellosSinCanjear: 7,
      metaCortes: 5,
      listoParaCanje: true,
      faltan: 0,
    });
    expect(progresoLealtad(3, 5).listoParaCanje).toBe(false);
    expect(progresoLealtad(3, 5).faltan).toBe(2);
  });
});

describe("calcularTotalConPremio", () => {
  it("servicio gratis deja el total en 0 y el descuento redondea en centavos", () => {
    expect(
      calcularTotalConPremio(15000, { tipo: "servicio_gratis", porcentaje: null }),
    ).toBe(0);
    expect(
      calcularTotalConPremio(15000, {
        tipo: "descuento_porcentaje",
        porcentaje: 20,
      }),
    ).toBe(12000);
    expect(
      calcularTotalConPremio(9999, {
        tipo: "descuento_porcentaje",
        porcentaje: 10,
      }),
    ).toBe(8999);
    expect(
      calcularTotalConPremio(9999, {
        tipo: "descuento_porcentaje",
        porcentaje: 100,
      }),
    ).toBe(0);
  });
});

describe("textoPremioLealtad", () => {
  it("usa el texto del dueño y si no deriva uno legible", () => {
    expect(
      textoPremioLealtad({
        tipo: "descuento_porcentaje",
        porcentaje: 20,
        servicioId: null,
        servicioNombre: null,
        texto: "20% en tu corte",
      }),
    ).toBe("20% en tu corte");
    expect(
      textoPremioLealtad({
        tipo: "descuento_porcentaje",
        porcentaje: 20,
        servicioId: null,
        servicioNombre: null,
        texto: null,
      }),
    ).toBe("20% de descuento");
    expect(
      textoPremioLealtad({
        tipo: "servicio_gratis",
        porcentaje: null,
        servicioId: "s1",
        servicioNombre: "Corte",
        texto: " ",
      }),
    ).toBe("Servicio gratis: Corte");
  });
});

describe("validarConfigLealtad", () => {
  it("acepta una configuración coherente", () => {
    expect(validarConfigLealtad(CONFIG_BASE).ok).toBe(true);
    expect(
      validarConfigLealtad({
        ...CONFIG_BASE,
        premioTipo: "servicio_gratis",
        premioServicioId: "servicio-1",
        premioPorcentaje: null,
      }).ok,
    ).toBe(true);
  });

  it("rechaza meta, premio, texto, selección, color e icono inválidos", () => {
    expect(validarConfigLealtad({ ...CONFIG_BASE, metaCortes: 1 }).ok).toBe(false);
    expect(validarConfigLealtad({ ...CONFIG_BASE, metaCortes: 51 }).ok).toBe(false);
    expect(
      validarConfigLealtad({ ...CONFIG_BASE, premioPorcentaje: 0 }).ok,
    ).toBe(false);
    expect(
      validarConfigLealtad({ ...CONFIG_BASE, premioPorcentaje: null }).ok,
    ).toBe(false);
    expect(
      validarConfigLealtad({
        ...CONFIG_BASE,
        premioTipo: "servicio_gratis",
        premioServicioId: null,
        premioPorcentaje: null,
      }).ok,
    ).toBe(false);
    expect(
      validarConfigLealtad({ ...CONFIG_BASE, premioTexto: "x".repeat(81) }).ok,
    ).toBe(false);
    expect(
      validarConfigLealtad({
        ...CONFIG_BASE,
        serviciosCuentan: "seleccionados",
        serviciosIds: [],
      }).ok,
    ).toBe(false);
    expect(
      validarConfigLealtad({ ...CONFIG_BASE, colorTarjeta: "azul" }).ok,
    ).toBe(false);
    expect(
      validarConfigLealtad({ ...CONFIG_BASE, iconoSello: "corazon" }).ok,
    ).toBe(false);
  });
});

describe("primerNombreCliente", () => {
  it("se queda con el nombre de pila", () => {
    expect(primerNombreCliente("Ana María López")).toBe("Ana");
    expect(primerNombreCliente(null)).toBe("Cliente");
    expect(primerNombreCliente("  Luis  ")).toBe("Luis");
  });
});
