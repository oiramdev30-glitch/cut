import { describe, expect, it, vi } from "vitest";

import {
  borradorAjustesInicial,
  guardarAjustesBorrador,
  normalizarTelefonoBorrador,
  sonIgualesAjustes,
  type BorradorAjustes,
} from "@/lib/ajustes-borrador";
import { normalizarNumeroBorrador } from "@/lib/borrador";
import {
  borradorPerfilInicial,
  guardarPerfilBorrador,
  sonIgualesPerfil,
} from "@/lib/perfil-borrador";
import {
  borradorServicioInicial,
  guardarServicioBorrador,
  sonIgualesServicio,
  sonPreciosIgualesBorrador,
} from "@/lib/servicio-borrador";

const AJUSTES_GUARDADOS = {
  nombre: "Navaja & Estilo",
  telefonoWhatsapp: "+523312345678",
  direccion: "Calle Ejemplo 123",
  pasoAgendaMin: 15,
  antelacionMinMin: 60,
  anticipacionMaxDias: 30,
  bufferMin: 10,
  horasLimiteCancelacion: 12,
};

describe("normalizarNumeroBorrador", () => {
  it("colapsa ceros a la izquierda, decimales .0 y espacios", () => {
    expect(normalizarNumeroBorrador("015")).toBe("15");
    expect(normalizarNumeroBorrador("15.0")).toBe("15");
    expect(normalizarNumeroBorrador(" 15 ")).toBe("15");
    expect(normalizarNumeroBorrador("")).toBe("");
    expect(normalizarNumeroBorrador("abc")).toBe("abc");
  });
});

describe("sonIgualesAjustes", () => {
  it("el borrador inicial no tiene cambios", () => {
    const inicial = borradorAjustesInicial(AJUSTES_GUARDADOS);
    expect(sonIgualesAjustes(inicial, inicial)).toBe(true);
  });

  it("revertir al valor guardado elimina los cambios", () => {
    const guardado = borradorAjustesInicial(AJUSTES_GUARDADOS);
    const editado: BorradorAjustes = {
      ...guardado,
      nombre: "Otro nombre",
      bufferMin: "20",
    };
    expect(sonIgualesAjustes(editado, guardado)).toBe(false);
    expect(
      sonIgualesAjustes(
        { ...editado, nombre: guardado.nombre, bufferMin: guardado.bufferMin },
        guardado,
      ),
    ).toBe(true);
  });

  it("ignora espacios extra y formato del teléfono", () => {
    const guardado = borradorAjustesInicial(AJUSTES_GUARDADOS);
    const conEspacios: BorradorAjustes = {
      ...guardado,
      nombre: "  Navaja &   Estilo ",
      telefono: "+52 33 1234 5678",
      direccion: " Calle   Ejemplo 123  ",
    };
    expect(normalizarTelefonoBorrador("+52 (33) 1234-5678")).toBe(
      "+523312345678",
    );
    expect(sonIgualesAjustes(conEspacios, guardado)).toBe(true);
  });

  it("compara números por valor, no por texto", () => {
    const guardado = borradorAjustesInicial(AJUSTES_GUARDADOS);
    expect(
      sonIgualesAjustes({ ...guardado, bufferMin: "010" }, guardado),
    ).toBe(true);
    expect(
      sonIgualesAjustes({ ...guardado, bufferMin: "10.0" }, guardado),
    ).toBe(true);
    expect(
      sonIgualesAjustes({ ...guardado, pasoAgendaMin: "30" }, guardado),
    ).toBe(false);
    expect(
      sonIgualesAjustes({ ...guardado, antelacionMinMin: "" }, guardado),
    ).toBe(false);
  });
});

describe("guardarAjustesBorrador", () => {
  it("sin cambios no llama a la acción", async () => {
    const guardado = borradorAjustesInicial(AJUSTES_GUARDADOS);
    const actualizar = vi.fn(async () => ({ ok: true as const }));

    const resultado = await guardarAjustesBorrador({
      borrador: { ...guardado, bufferMin: "010" },
      guardado,
      acciones: { actualizar },
    });

    expect(resultado.ok).toBe(true);
    expect(actualizar).not.toHaveBeenCalled();
  });

  it("con cambios llama una vez con el borrador y con error no aplica", async () => {
    const guardado = borradorAjustesInicial(AJUSTES_GUARDADOS);
    const borrador: BorradorAjustes = { ...guardado, nombre: "Nuevo nombre" };
    const actualizarOk = vi.fn(async () => ({ ok: true as const }));

    const ok = await guardarAjustesBorrador({
      borrador,
      guardado,
      acciones: { actualizar: actualizarOk },
    });
    expect(ok).toEqual({ ok: true, valor: borrador });
    expect(actualizarOk).toHaveBeenCalledTimes(1);
    expect(actualizarOk).toHaveBeenCalledWith(borrador);

    const actualizarError = vi.fn(async () => ({
      ok: false as const,
      error: "Escribe un WhatsApp válido de 10 dígitos.",
    }));
    const fallo = await guardarAjustesBorrador({
      borrador,
      guardado,
      acciones: { actualizar: actualizarError },
    });
    expect(fallo).toEqual({
      ok: false,
      error: "Escribe un WhatsApp válido de 10 dígitos.",
      codigo: undefined,
    });
  });
});

describe("perfil", () => {
  it("compara el nombre con espacios colapsados y revertir no cambia", () => {
    const guardado = borradorPerfilInicial("Ana María");
    expect(sonIgualesPerfil({ nombre: "  Ana   María " }, guardado)).toBe(true);
    expect(sonIgualesPerfil({ nombre: "Ana" }, guardado)).toBe(false);
    expect(
      sonIgualesPerfil({ nombre: guardado.nombre }, guardado),
    ).toBe(true);
  });

  it("sin cambios no llama a la acción; con cambios la llama una vez", async () => {
    const guardado = borradorPerfilInicial("Ana María");
    const actualizar = vi.fn(async () => ({ ok: true as const }));

    const sinCambios = await guardarPerfilBorrador({
      borrador: { nombre: "Ana María  " },
      guardado,
      acciones: { actualizar },
    });
    expect(sinCambios.ok).toBe(true);
    expect(actualizar).not.toHaveBeenCalled();

    const conCambios = await guardarPerfilBorrador({
      borrador: { nombre: "Ana Lucía" },
      guardado,
      acciones: { actualizar },
    });
    expect(conCambios).toEqual({ ok: true, valor: { nombre: "Ana Lucía" } });
    expect(actualizar).toHaveBeenCalledTimes(1);
  });
});

const SERVICIO_GUARDADO = {
  nombre: "Corte clásico",
  duracionMin: 30,
  precioCentavos: 15050,
  orden: 0,
};

describe("sonIgualesServicio / precios", () => {
  it("el borrador inicial no tiene cambios y el precio nace en pesos", () => {
    const inicial = borradorServicioInicial(SERVICIO_GUARDADO);
    expect(inicial.precio).toBe("150.50");
    expect(sonIgualesServicio(inicial, inicial)).toBe(true);
  });

  it("el precio se compara en centavos: 150.5 equivale a 150.50", () => {
    expect(sonPreciosIgualesBorrador("150.5", "150.50")).toBe(true);
    expect(sonPreciosIgualesBorrador("150", "150.00")).toBe(true);
    expect(sonPreciosIgualesBorrador(" 150.50 ", "150.5")).toBe(true);
    expect(sonPreciosIgualesBorrador("151", "150.50")).toBe(false);
    expect(sonPreciosIgualesBorrador("abc", "150.50")).toBe(false);
    expect(sonPreciosIgualesBorrador("abc", "abc")).toBe(true);
  });

  it("revertir nombre, duración u orden elimina los cambios", () => {
    const guardado = borradorServicioInicial(SERVICIO_GUARDADO);
    const editado = {
      ...guardado,
      nombre: "Corte  premium",
      duracionMin: "045",
      orden: "2",
    };
    expect(sonIgualesServicio(editado, guardado)).toBe(false);
    expect(
      sonIgualesServicio(
        { ...editado, nombre: " Corte clásico ", duracionMin: "30", orden: "0" },
        guardado,
      ),
    ).toBe(true);
    expect(
      sonIgualesServicio({ ...guardado, precio: "150.5" }, guardado),
    ).toBe(true);
  });
});

describe("guardarServicioBorrador", () => {
  it("sin cambios no llama a la acción", async () => {
    const guardado = borradorServicioInicial(SERVICIO_GUARDADO);
    const actualizar = vi.fn(async () => ({ ok: true as const }));

    const resultado = await guardarServicioBorrador({
      borrador: { ...guardado, duracionMin: "030" },
      guardado,
      servicioId: "servicio-1",
      acciones: { actualizar },
    });

    expect(resultado.ok).toBe(true);
    expect(actualizar).not.toHaveBeenCalled();
  });

  it("con cambios llama una vez con el id y propaga el error", async () => {
    const guardado = borradorServicioInicial(SERVICIO_GUARDADO);
    const borrador = { ...guardado, precio: "180" };
    const actualizarOk = vi.fn(async () => ({ ok: true as const }));

    const ok = await guardarServicioBorrador({
      borrador,
      guardado,
      servicioId: "servicio-1",
      acciones: { actualizar: actualizarOk },
    });
    expect(ok).toEqual({ ok: true, valor: borrador });
    expect(actualizarOk).toHaveBeenCalledTimes(1);
    expect(actualizarOk).toHaveBeenCalledWith("servicio-1", borrador);

    const actualizarError = vi.fn(async () => ({
      ok: false as const,
      error: "Escribe un precio válido, sin negativos y con máximo dos decimales.",
    }));
    const fallo = await guardarServicioBorrador({
      borrador,
      guardado,
      servicioId: "servicio-1",
      acciones: { actualizar: actualizarError },
    });
    expect(fallo.ok).toBe(false);
    expect(actualizarError).toHaveBeenCalledTimes(1);
  });
});
