import { describe, expect, it, vi } from "vitest";

import {
  MENSAJE_SALIDA,
  estadoBarraGuardado,
  estadoConfirmacionSalida,
  normalizarEspacios,
  normalizarHexBorrador,
  requiereConfirmacionSalida,
  resultadoDecisionSalida,
  type ResultadoPaso,
} from "../src/lib/borrador";
import {
  borradorMarcaInicial,
  guardarMarcaBorrador,
  sonIgualesMarca,
  validarCamposMarcaBorrador,
  type AccionesGuardadoMarca,
  type BorradorMarca,
} from "../src/lib/marca-borrador";

function borradorBase(): BorradorMarca {
  return borradorMarcaInicial({
    logoUrl: null,
    colorAcento: null,
    descripcion: null,
    instagram: null,
  });
}

function archivoLogo(nombre = "logo.png", bytes = 8): File {
  return new File([new Uint8Array(bytes)], nombre, { type: "image/png" });
}

function accionesFalsas(options?: {
  logoOk?: boolean;
  quitarOk?: boolean;
  camposOk?: boolean;
  logoUrl?: string | null;
}) {
  const secuencia: string[] = [];
  const subirLogo = vi.fn(
    async (archivo: File): Promise<ResultadoPaso<{ logoUrl: string | null }>> => {
      secuencia.push(`logo:${archivo.name}`);
      if (options?.logoOk === false) {
        return { ok: false, error: "El logo no puede pesar más de 2 MB." };
      }
      return {
        ok: true,
        valor: { logoUrl: options?.logoUrl ?? "https://cdn.example/nuevo.png" },
      };
    }
  );
  const quitarLogo = vi.fn(
    async (): Promise<ResultadoPaso<{ logoUrl: null }>> => {
      secuencia.push("quitar-logo");
      if (options?.quitarOk === false) {
        return { ok: false, error: "No pudimos quitar el logo." };
      }
      return { ok: true, valor: { logoUrl: null } };
    }
  );
  const guardarCampos = vi.fn(
    async (campos: {
      colorAcento: string;
      descripcion: string;
      instagram: string;
    }): Promise<ResultadoPaso<undefined>> => {
      secuencia.push(
        `campos:${campos.colorAcento}|${campos.descripcion}|${campos.instagram}`
      );
      if (options?.camposOk === false) {
        return { ok: false, error: "No pudimos guardar los cambios." };
      }
      return { ok: true };
    }
  );

  const acciones: AccionesGuardadoMarca = {
    subirLogo,
    quitarLogo,
    guardarCampos,
  };

  return { acciones, subirLogo, quitarLogo, guardarCampos, secuencia };
}

describe("detección de cambios del borrador de marca", () => {
  it("vuelve a estado sin cambios al revertir todos los campos", () => {
    const guardado = borradorMarcaInicial({
      logoUrl: "https://cdn.example/logo.png",
      colorAcento: "#2563eb",
      descripcion: "Corte clásico",
      instagram: "https://instagram.com/barberia_a",
    });

    const modificado: BorradorMarca = {
      ...guardado,
      colorAcento: "#34d399",
      descripcion: "Otro texto",
      instagram: "@otro_usuario",
      quitarLogo: true,
    };

    expect(sonIgualesMarca(modificado, guardado)).toBe(false);

    const revertido: BorradorMarca = {
      ...guardado,
      colorAcento: "#2563eb",
      descripcion: "Corte clásico",
      instagram: "https://instagram.com/barberia_a",
      quitarLogo: false,
    };

    expect(sonIgualesMarca(revertido, guardado)).toBe(true);
  });

  it("normaliza mayúsculas del hex y espacios de los textos", () => {
    expect(normalizarHexBorrador("  #34D399 ")).toBe("#34d399");
    expect(normalizarEspacios("  Corte   clásico \n y barba ")).toBe(
      "Corte clásico y barba"
    );

    const guardado = borradorMarcaInicial({
      logoUrl: null,
      colorAcento: "#34d399",
      descripcion: "Corte clásico y barba",
      instagram: "https://instagram.com/barberia_a",
    });

    const equivalente: BorradorMarca = {
      ...guardado,
      colorAcento: " #34D399 ",
      descripcion: "  Corte   clásico  y barba  ",
      instagram: " https://instagram.com/barberia_a ",
    };

    expect(sonIgualesMarca(equivalente, guardado)).toBe(true);

    expect(
      sonIgualesMarca(
        { ...equivalente, descripcion: "Corte clásico y barba larga" },
        guardado
      )
    ).toBe(false);
  });

  it("cuenta un logo pendiente como cambio aunque el resto esté igual", () => {
    const guardado = borradorMarcaInicial({
      logoUrl: null,
      colorAcento: null,
      descripcion: "Descripción",
      instagram: null,
    });

    const conArchivo: BorradorMarca = {
      ...guardado,
      logoArchivo: archivoLogo("primero.png"),
    };
    expect(sonIgualesMarca(conArchivo, guardado)).toBe(false);

    const conOtroArchivo: BorradorMarca = {
      ...guardado,
      logoArchivo: archivoLogo("ultimo.png"),
    };
    expect(sonIgualesMarca(conOtroArchivo, conArchivo)).toBe(false);

    expect(
      sonIgualesMarca({ ...guardado, logoArchivo: null }, guardado)
    ).toBe(true);
  });

  it("cuenta quitar un logo existente como cambio, pero no si no había logo", () => {
    const conLogo = borradorMarcaInicial({
      logoUrl: "https://cdn.example/logo.png",
      colorAcento: null,
      descripcion: null,
      instagram: null,
    });
    const quitar: BorradorMarca = {
      ...conLogo,
      logoArchivo: null,
      quitarLogo: true,
    };
    expect(sonIgualesMarca(quitar, conLogo)).toBe(false);

    const sinLogo = borradorBase();
    expect(
      sonIgualesMarca({ ...sinLogo, quitarLogo: true }, sinLogo)
    ).toBe(true);
  });
});

describe("estado de la barra de guardado y confirmación de salida", () => {
  it("sin cambios solo muestra Regresar a la izquierda", () => {
    expect(
      estadoBarraGuardado({ hayCambios: false, guardando: false })
    ).toEqual({
      mostrarRegresar: true,
      mostrarGuardar: false,
      deshabilitarGuardar: false,
      etiquetaGuardar: "Guardar cambios",
      estado: "sin_cambios",
    });
  });

  it("con cambios muestra Guardar cambios a la derecha", () => {
    expect(
      estadoBarraGuardado({ hayCambios: true, guardando: false })
    ).toEqual({
      mostrarRegresar: true,
      mostrarGuardar: true,
      deshabilitarGuardar: false,
      etiquetaGuardar: "Guardar cambios",
      estado: "con_cambios",
    });
  });

  it("mientras guarda muestra Guardando... y deshabilita el botón", () => {
    expect(
      estadoBarraGuardado({ hayCambios: true, guardando: true })
    ).toEqual({
      mostrarRegresar: true,
      mostrarGuardar: true,
      deshabilitarGuardar: true,
      etiquetaGuardar: "Guardando...",
      estado: "guardando",
    });
  });

  it("solo pide confirmación al salir si hay cambios", () => {
    expect(requiereConfirmacionSalida(false)).toBe(false);
    expect(requiereConfirmacionSalida(true)).toBe(true);

    expect(estadoConfirmacionSalida(true)).toEqual({
      visible: true,
      mensaje: MENSAJE_SALIDA,
      botonSeguir: "Seguir editando",
      botonDescartar: "Descartar cambios",
    });
    expect(estadoConfirmacionSalida(false).visible).toBe(false);
    expect(MENSAJE_SALIDA).toBe(
      "¿Seguro que quieres regresar? Se perderán los cambios no guardados"
    );
  });

  it("Seguir editando cierra sin navegar; Descartar cambios navega", () => {
    expect(resultadoDecisionSalida("seguir_editando")).toEqual({
      cerrarDialogo: true,
      descartarCambios: false,
      navegar: false,
    });
    expect(resultadoDecisionSalida("descartar_cambios")).toEqual({
      cerrarDialogo: true,
      descartarCambios: true,
      navegar: true,
    });
  });
});

describe("guardado ordenado del borrador de marca", () => {
  it("valida los campos con las reglas existentes sin subir el logo si son inválidos", async () => {
    const guardado = borradorBase();
    const borrador: BorradorMarca = {
      ...guardado,
      colorAcento: "azul",
      logoArchivo: archivoLogo(),
    };
    const { acciones, subirLogo, guardarCampos } = accionesFalsas();

    const resultado = await guardarMarcaBorrador({
      borrador,
      guardado,
      acciones,
    });

    expect(resultado).toMatchObject({
      ok: false,
      campo: "campos",
      codigo: "COLOR_INVALIDO",
      logoAplicado: false,
      camposAplicados: false,
    });
    expect(subirLogo).not.toHaveBeenCalled();
    expect(guardarCampos).not.toHaveBeenCalled();
    expect(borrador.colorAcento).toBe("azul");
    expect(borrador.logoArchivo?.name).toBe("logo.png");
    expect(validarCamposMarcaBorrador(borrador)).toMatchObject({
      ok: false,
      codigo: "COLOR_INVALIDO",
    });
  });

  it("sube el logo primero y luego guarda los campos", async () => {
    const guardado: BorradorMarca = {
      ...borradorBase(),
      logoUrl: "https://cdn.example/viejo.png",
    };
    const archivo = archivoLogo("nuevo.png");
    const borrador: BorradorMarca = {
      ...guardado,
      logoArchivo: archivo,
      quitarLogo: false,
      colorAcento: "#34D399",
      descripcion: "Corte clásico",
      instagram: "@barberia_a",
    };
    const { acciones, secuencia } = accionesFalsas();

    const resultado = await guardarMarcaBorrador({
      borrador,
      guardado,
      acciones,
    });

    expect(resultado).toEqual({
      ok: true,
      logoUrl: "https://cdn.example/nuevo.png",
      logoAplicado: true,
      camposAplicados: true,
    });
    expect(secuencia).toEqual([
      "logo:nuevo.png",
      "campos:#34D399|Corte clásico|@barberia_a",
    ]);
  });

  it("solo usa el último archivo seleccionado", async () => {
    const guardado = borradorBase();
    const primero = archivoLogo("primero.png");
    const ultimo = archivoLogo("ultimo.png");
    const borrador: BorradorMarca = {
      ...guardado,
      logoArchivo: ultimo,
    };
    const { acciones, subirLogo, secuencia } = accionesFalsas();

    await guardarMarcaBorrador({ borrador, guardado, acciones });

    expect(subirLogo).toHaveBeenCalledTimes(1);
    expect(subirLogo).toHaveBeenCalledWith(ultimo);
    expect(subirLogo).not.toHaveBeenCalledWith(primero);
    expect(secuencia).toEqual(["logo:ultimo.png"]);
  });

  it("si falla el logo no guarda los demás campos y conserva el borrador", async () => {
    const guardado = borradorBase();
    const borrador: BorradorMarca = {
      ...guardado,
      logoArchivo: archivoLogo("logo.png"),
      colorAcento: "#34d399",
      descripcion: "Corte clásico",
      instagram: "@barberia_a",
    };
    const { acciones, guardarCampos } = accionesFalsas({ logoOk: false });

    const resultado = await guardarMarcaBorrador({
      borrador,
      guardado,
      acciones,
    });

    expect(resultado).toMatchObject({
      ok: false,
      campo: "logo",
      error: "El logo no puede pesar más de 2 MB.",
      logoAplicado: false,
      logoUrl: null,
      camposAplicados: false,
    });
    expect(guardarCampos).not.toHaveBeenCalled();
    expect(borrador).toMatchObject({
      colorAcento: "#34d399",
      descripcion: "Corte clásico",
      instagram: "@barberia_a",
    });
    expect(borrador.logoArchivo?.name).toBe("logo.png");
  });

  it("quitar el logo se ejecuta antes que los campos y se detiene si falla", async () => {
    const guardado: BorradorMarca = {
      ...borradorBase(),
      logoUrl: "https://cdn.example/logo.png",
    };
    const borrador: BorradorMarca = {
      ...guardado,
      quitarLogo: true,
      descripcion: "Nueva descripción",
    };
    const ok = accionesFalsas();
    const resultadoOk = await guardarMarcaBorrador({
      borrador,
      guardado,
      acciones: ok.acciones,
    });
    expect(resultadoOk).toEqual({
      ok: true,
      logoUrl: null,
      logoAplicado: true,
      camposAplicados: true,
    });
    expect(ok.secuencia).toEqual([
      "quitar-logo",
      "campos:|Nueva descripción|",
    ]);

    const falla = accionesFalsas({ quitarOk: false });
    const resultadoFallo = await guardarMarcaBorrador({
      borrador,
      guardado,
      acciones: falla.acciones,
    });
    expect(resultadoFallo).toMatchObject({
      ok: false,
      campo: "logo",
      error: "No pudimos quitar el logo.",
      logoAplicado: false,
      logoUrl: "https://cdn.example/logo.png",
      camposAplicados: false,
    });
    expect(falla.guardarCampos).not.toHaveBeenCalled();
    expect(borrador.quitarLogo).toBe(true);
    expect(borrador.descripcion).toBe("Nueva descripción");
  });

  it("si el logo se guarda pero fallan los campos, informa el fallo y conserva los edits", async () => {
    const guardado = borradorBase();
    const borrador: BorradorMarca = {
      ...guardado,
      logoArchivo: archivoLogo("logo.png"),
      colorAcento: "#34d399",
      descripcion: "Corte clásico",
    };
    const { acciones, secuencia } = accionesFalsas({ camposOk: false });

    const resultado = await guardarMarcaBorrador({
      borrador,
      guardado,
      acciones,
    });

    expect(resultado).toMatchObject({
      ok: false,
      campo: "campos",
      error: "No pudimos guardar los cambios.",
      logoAplicado: true,
      logoUrl: "https://cdn.example/nuevo.png",
      camposAplicados: false,
    });
    expect(secuencia).toEqual([
      "logo:logo.png",
      "campos:#34d399|Corte clásico|",
    ]);
    expect(borrador.descripcion).toBe("Corte clásico");
  });

  it("no llama acciones si no hay cambios por valor", async () => {
    const guardado = borradorMarcaInicial({
      logoUrl: "https://cdn.example/logo.png",
      colorAcento: "#34d399",
      descripcion: "Corte clásico",
      instagram: "https://instagram.com/barberia_a",
    });
    const borrador: BorradorMarca = {
      ...guardado,
      colorAcento: "#34D399",
      descripcion: "  Corte   clásico ",
    };
    const { acciones, subirLogo, quitarLogo, guardarCampos } =
      accionesFalsas();

    const resultado = await guardarMarcaBorrador({
      borrador,
      guardado,
      acciones,
    });

    expect(resultado).toEqual({
      ok: true,
      logoUrl: "https://cdn.example/logo.png",
      logoAplicado: false,
      camposAplicados: false,
    });
    expect(subirLogo).not.toHaveBeenCalled();
    expect(quitarLogo).not.toHaveBeenCalled();
    expect(guardarCampos).not.toHaveBeenCalled();
  });
});
