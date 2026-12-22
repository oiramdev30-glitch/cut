import {
  ejecutarPasosEnOrden,
  normalizarEspacios,
  normalizarHexBorrador,
  type PasoGuardado,
  type ResultadoPaso,
} from "./borrador";
import { normalizarInstagram, validarColorAcento } from "./marca";

export interface BorradorMarca {
  logoUrl: string | null;
  logoArchivo: File | null;
  quitarLogo: boolean;
  colorAcento: string;
  descripcion: string;
  instagram: string;
}

export interface MarcaGuardadaInicial {
  logoUrl: string | null;
  colorAcento: string | null;
  descripcion: string | null;
  instagram: string | null;
}

export function borradorMarcaInicial(
  marca: MarcaGuardadaInicial
): BorradorMarca {
  return {
    logoUrl: marca.logoUrl,
    logoArchivo: null,
    quitarLogo: false,
    colorAcento: marca.colorAcento ?? "",
    descripcion: marca.descripcion ?? "",
    instagram: marca.instagram ?? "",
  };
}

export function camposMarcaCambiaron(
  borrador: Pick<BorradorMarca, "colorAcento" | "descripcion" | "instagram">,
  guardado: Pick<BorradorMarca, "colorAcento" | "descripcion" | "instagram">
): boolean {
  return (
    normalizarHexBorrador(borrador.colorAcento) !==
      normalizarHexBorrador(guardado.colorAcento) ||
    normalizarEspacios(borrador.descripcion) !==
      normalizarEspacios(guardado.descripcion) ||
    normalizarEspacios(borrador.instagram) !==
      normalizarEspacios(guardado.instagram)
  );
}

/**
 * Compara el borrador contra el último estado guardado. El hex se normaliza a
 * minúsculas y los textos colapsan espacios; cualquier logo pendiente (archivo
 * nuevo o eliminación de un logo existente) cuenta como cambio.
 */
export function sonIgualesMarca(
  borrador: BorradorMarca,
  guardado: BorradorMarca
): boolean {
  if (borrador.logoUrl !== guardado.logoUrl) {
    return false;
  }

  const logoPendiente =
    borrador.logoArchivo !== null ||
    (borrador.quitarLogo && guardado.logoUrl !== null);

  if (logoPendiente) {
    return false;
  }

  return !camposMarcaCambiaron(borrador, guardado);
}

export type CodigoValidacionMarca =
  | "COLOR_INVALIDO"
  | "CONTRASTE_BAJO"
  | "INSTAGRAM_INVALIDO"
  | "DATOS_INVALIDOS";

export type ValidacionCamposMarca =
  | { ok: true }
  | { ok: false; codigo: CodigoValidacionMarca; error: string };

/**
 * Prevalidación de presentación con las mismas funciones puras que usa el
 * servidor. No sustituye la validación del servidor: evita iniciar la subida
 * del logo cuando los campos ya son inválidos.
 */
export function validarCamposMarcaBorrador(
  campos: Pick<BorradorMarca, "colorAcento" | "descripcion" | "instagram">
): ValidacionCamposMarca {
  const color = validarColorAcento(campos.colorAcento);
  if (!color.ok) {
    return {
      ok: false,
      codigo: color.code,
      error:
        color.code === "COLOR_INVALIDO"
          ? "El color debe ser un hex de 6 dígitos, por ejemplo #2563eb."
          : "El color no tiene suficiente contraste sobre el fondo oscuro. Elige uno más claro.",
    };
  }

  if (campos.descripcion.trim().length > 280) {
    return {
      ok: false,
      codigo: "DATOS_INVALIDOS",
      error:
        "Revisa los campos: la descripción admite máximo 280 caracteres.",
    };
  }

  const instagram = normalizarInstagram(campos.instagram);
  if (!instagram.ok) {
    return {
      ok: false,
      codigo: instagram.code,
      error:
        "Escribe un usuario de Instagram o un enlace https://instagram.com/… válido.",
    };
  }

  return { ok: true };
}

export interface AccionesGuardadoMarca {
  subirLogo: (
    archivo: File
  ) => Promise<ResultadoPaso<{ logoUrl: string | null }>>;
  quitarLogo: () => Promise<ResultadoPaso<{ logoUrl: null }>>;
  guardarCampos: (campos: {
    colorAcento: string;
    descripcion: string;
    instagram: string;
  }) => Promise<ResultadoPaso<undefined>>;
}

export interface EntradaGuardadoMarca {
  borrador: BorradorMarca;
  guardado: BorradorMarca;
  acciones: AccionesGuardadoMarca;
}

export type ResultadoGuardarMarca =
  | {
      ok: true;
      logoUrl: string | null;
      logoAplicado: boolean;
      camposAplicados: boolean;
    }
  | {
      ok: false;
      campo: "logo" | "campos";
      error: string;
      codigo?: string;
      logoAplicado: boolean;
      logoUrl: string | null;
      camposAplicados: false;
    };

/**
 * Estrategia de guardado de Marca:
 * 1. Prevalida los campos con las reglas puras existentes.
 * 2. Ejecuta primero el logo (subir o quitar). Si falla, no toca los campos.
 * 3. Solo si el logo tuvo éxito actualiza color, descripción e Instagram.
 *
 * Si falla un campo después de que el logo se guardó, se informa el error y se
 * conserva el borrador; reintentar vuelve a subir/reemplazar el logo de forma
 * idempotente y aplica los campos corregidos.
 */
export async function guardarMarcaBorrador({
  borrador,
  guardado,
  acciones,
}: EntradaGuardadoMarca): Promise<ResultadoGuardarMarca> {
  const validacion = validarCamposMarcaBorrador(borrador);
  if (!validacion.ok) {
    return {
      ok: false,
      campo: "campos",
      codigo: validacion.codigo,
      error: validacion.error,
      logoAplicado: false,
      logoUrl: guardado.logoUrl,
      camposAplicados: false,
    };
  }

  let logoUrl = guardado.logoUrl;
  let logoAplicado = false;

  const pasos: PasoGuardado<undefined>[] = [];

  if (borrador.logoArchivo) {
    const archivo = borrador.logoArchivo;
    pasos.push({
      campo: "logo",
      ejecutar: async () => {
        const resultado = await acciones.subirLogo(archivo);
        if (!resultado.ok) {
          return resultado;
        }

        logoUrl = resultado.valor?.logoUrl ?? null;
        logoAplicado = true;
        return { ok: true };
      },
    });
  } else if (borrador.quitarLogo && guardado.logoUrl !== null) {
    pasos.push({
      campo: "logo",
      ejecutar: async () => {
        const resultado = await acciones.quitarLogo();
        if (!resultado.ok) {
          return resultado;
        }

        logoUrl = null;
        logoAplicado = true;
        return { ok: true };
      },
    });
  }

  const camposCambiaron = camposMarcaCambiaron(borrador, guardado);
  if (camposCambiaron) {
    pasos.push({
      campo: "campos",
      ejecutar: async () => {
        const resultado = await acciones.guardarCampos({
          colorAcento: borrador.colorAcento,
          descripcion: borrador.descripcion,
          instagram: borrador.instagram,
        });

        if (!resultado.ok) {
          return resultado;
        }

        return { ok: true };
      },
    });
  }

  const resultado = await ejecutarPasosEnOrden(pasos);
  if (!resultado.ok) {
    return {
      ok: false,
      campo: resultado.campo === "logo" ? "logo" : "campos",
      error: resultado.error,
      codigo: resultado.codigo,
      logoAplicado,
      logoUrl,
      camposAplicados: false,
    };
  }

  return {
    ok: true,
    logoUrl,
    logoAplicado,
    camposAplicados: camposCambiaron,
  };
}
