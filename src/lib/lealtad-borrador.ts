import {
  normalizarEspacios,
  normalizarHexBorrador,
  sonNumerosIgualesBorrador,
  type ResultadoPaso,
} from "./borrador";
import {
  LEALTAD_META_OPCIONES,
  type ConfigLealtadValidable,
} from "./lealtad";

export const META_OTRO = "__otro";

/** Borrador del formulario de Promociones, con los campos como texto. */
export interface BorradorPromocion {
  activa: boolean;
  metaOpcion: string;
  metaOtro: string;
  premioTipo: string;
  premioServicioId: string;
  premioPorcentaje: string;
  premioTexto: string;
  serviciosCuentan: string;
  serviciosIds: string[];
  colorTarjeta: string;
  iconoSello: string;
}

export interface PromocionGuardadaInicial {
  activa: boolean;
  metaCortes: number;
  premioTipo: string;
  premioServicioId: string | null;
  premioPorcentaje: number | null;
  premioTexto: string | null;
  serviciosCuentan: string;
  serviciosIds: readonly string[];
  colorTarjeta: string;
  iconoSello: string;
}

export function borradorPromocionInicial(
  config: PromocionGuardadaInicial,
): BorradorPromocion {
  const esOpcionPrevista = (LEALTAD_META_OPCIONES as readonly number[]).includes(
    config.metaCortes,
  );

  return {
    activa: config.activa,
    metaOpcion: esOpcionPrevista ? String(config.metaCortes) : META_OTRO,
    metaOtro: esOpcionPrevista ? "" : String(config.metaCortes),
    premioTipo: config.premioTipo,
    premioServicioId: config.premioServicioId ?? "",
    premioPorcentaje:
      config.premioPorcentaje === null ? "" : String(config.premioPorcentaje),
    premioTexto: config.premioTexto ?? "",
    serviciosCuentan: config.serviciosCuentan,
    serviciosIds: [...config.serviciosIds].sort(),
    colorTarjeta: config.colorTarjeta,
    iconoSello: config.iconoSello,
  };
}

/** Meta efectiva del borrador ("otro" lee el campo numérico propio). */
export function metaEfectivaBorrador(borrador: BorradorPromocion): number {
  const texto =
    borrador.metaOpcion === META_OTRO ? borrador.metaOtro : borrador.metaOpcion;
  const numero = Number(texto.trim());
  return Number.isFinite(numero) ? numero : Number.NaN;
}

/**
 * Igualdad del borrador de Promociones: textos con espacios colapsados,
 * números por valor (meta efectiva y porcentaje), color sin distinguir
 * mayúsculas y servicios seleccionados como conjunto. Revertir al valor
 * guardado elimina los cambios.
 */
export function sonIgualesPromocion(
  borrador: BorradorPromocion,
  guardado: BorradorPromocion,
): boolean {
  const serviciosIguales =
    borrador.serviciosCuentan !== "seleccionados" ||
    guardado.serviciosCuentan !== "seleccionados" ||
    (borrador.serviciosIds.length === guardado.serviciosIds.length &&
      [...borrador.serviciosIds].sort().every((id, indice) => {
        return id === [...guardado.serviciosIds].sort()[indice];
      }));

  return (
    borrador.activa === guardado.activa &&
    sonNumerosIgualesBorrador(
      String(metaEfectivaBorrador(borrador)),
      String(metaEfectivaBorrador(guardado)),
    ) &&
    borrador.premioTipo === guardado.premioTipo &&
    borrador.premioServicioId.trim() === guardado.premioServicioId.trim() &&
    sonNumerosIgualesBorrador(
      borrador.premioPorcentaje,
      guardado.premioPorcentaje,
    ) &&
    normalizarEspacios(borrador.premioTexto) ===
      normalizarEspacios(guardado.premioTexto) &&
    borrador.serviciosCuentan === guardado.serviciosCuentan &&
    serviciosIguales &&
    normalizarHexBorrador(borrador.colorTarjeta) ===
      normalizarHexBorrador(guardado.colorTarjeta) &&
    borrador.iconoSello === guardado.iconoSello
  );
}

/** Traduce el borrador a la configuración que valida y guarda el servidor. */
export function prepararConfigLealtad(
  borrador: BorradorPromocion,
): ConfigLealtadValidable {
  const esGratis = borrador.premioTipo === "servicio_gratis";
  const porcentaje = Number(borrador.premioPorcentaje.trim());

  return {
    activa: borrador.activa,
    metaCortes: metaEfectivaBorrador(borrador),
    premioTipo: esGratis ? "servicio_gratis" : "descuento_porcentaje",
    premioServicioId:
      esGratis && borrador.premioServicioId.trim()
        ? borrador.premioServicioId.trim()
        : null,
    premioPorcentaje: esGratis
      ? null
      : Number.isFinite(porcentaje)
        ? porcentaje
        : null,
    premioTexto: borrador.premioTexto.trim() || null,
    serviciosCuentan:
      borrador.serviciosCuentan === "seleccionados"
        ? "seleccionados"
        : "todos",
    serviciosIds:
      borrador.serviciosCuentan === "seleccionados"
        ? [...borrador.serviciosIds]
        : [],
    colorTarjeta: borrador.colorTarjeta.trim(),
    iconoSello: borrador.iconoSello,
  };
}

export interface AccionesGuardadoPromocion {
  actualizar: (
    campos: ConfigLealtadValidable,
  ) => Promise<ResultadoPaso<undefined>>;
}

export interface EntradaGuardadoPromocion {
  borrador: BorradorPromocion;
  guardado: BorradorPromocion;
  acciones: AccionesGuardadoPromocion;
}

export type ResultadoGuardarPromocion =
  | { ok: true; valor: BorradorPromocion }
  | { ok: false; error: string; codigo?: string };

/** Guardado de Promociones en un paso, sin llamar a la acción si no cambió. */
export async function guardarPromocionBorrador({
  borrador,
  guardado,
  acciones,
}: EntradaGuardadoPromocion): Promise<ResultadoGuardarPromocion> {
  if (sonIgualesPromocion(borrador, guardado)) {
    return { ok: true, valor: borrador };
  }

  const resultado = await acciones.actualizar(prepararConfigLealtad(borrador));
  if (!resultado.ok) {
    return { ok: false, error: resultado.error, codigo: resultado.codigo };
  }

  return { ok: true, valor: borrador };
}
