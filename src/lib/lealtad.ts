import { primerNombre } from "./greeting";
import { esHexValido } from "./marca";

export type LealtadPremioTipo = "servicio_gratis" | "descuento_porcentaje";

export type LealtadServiciosCuentan = "todos" | "seleccionados";

export const MODULO_LEALTAD = "lealtad";

export const LEALTAD_META_OPCIONES = [5, 8, 10, 15] as const;

export const LEALTAD_ICONOS = [
  { id: "tijeras", label: "Tijeras" },
  { id: "estrella", label: "Estrella" },
  { id: "corona", label: "Corona" },
  { id: "destellos", label: "Destellos" },
  { id: "premio", label: "Premio" },
  { id: "ticket", label: "Ticket" },
] as const;

export type LealtadIconoId = (typeof LEALTAD_ICONOS)[number]["id"];

export const LEALTAD_COLORES_SUGERIDOS = [
  { nombre: "Azul", hex: "#2563eb" },
  { nombre: "Rojo", hex: "#e11d48" },
  { nombre: "Esmeralda", hex: "#10b981" },
  { nombre: "Ámbar", hex: "#f59e0b" },
  { nombre: "Violeta", hex: "#8b5cf6" },
  { nombre: "Cian", hex: "#06b6d4" },
] as const;

export interface LealtadPremio {
  tipo: LealtadPremioTipo;
  porcentaje: number | null;
  servicioId: string | null;
  servicioNombre: string | null;
  texto: string | null;
}

export interface ProgresoLealtad {
  sellosSinCanjear: number;
  metaCortes: number;
  listoParaCanje: boolean;
  faltan: number;
}

/**
 * Progreso puro: los sellos sin canjear se comparan contra la meta vigente.
 * Al canjear se consumen exactamente `metaCortes` sellos y los extra se
 * conservan para el siguiente premio. Si la meta baja (p. ej. de 10 a 5)
 * un cliente con 7 sellos queda listo sin tocar el historial.
 */
export function progresoLealtad(
  sellosSinCanjear: number,
  metaCortes: number,
): ProgresoLealtad {
  const sellos = Math.max(0, Math.floor(sellosSinCanjear));
  const meta = Math.max(0, Math.floor(metaCortes));

  return {
    sellosSinCanjear: sellos,
    metaCortes: meta,
    listoParaCanje: meta > 0 && sellos >= meta,
    faltan: Math.max(0, meta - sellos),
  };
}

/** Total en centavos tras aplicar el premio a una cita. */
export function calcularTotalConPremio(
  totalCentavos: number,
  premio: Pick<LealtadPremio, "tipo" | "porcentaje">,
): number {
  const total = Math.max(0, Math.floor(totalCentavos));

  if (premio.tipo === "servicio_gratis") {
    return 0;
  }

  const porcentaje = Math.min(100, Math.max(0, premio.porcentaje ?? 0));
  return Math.round((total * (100 - porcentaje)) / 100);
}

/** Texto visible del premio: el del dueño si lo escribió; si no, el derivado. */
export function textoPremioLealtad(premio: LealtadPremio): string {
  const texto = premio.texto?.trim() ?? "";
  if (texto) {
    return texto;
  }

  if (premio.tipo === "servicio_gratis") {
    return premio.servicioNombre
      ? `Servicio gratis: ${premio.servicioNombre}`
      : "Servicio gratis";
  }

  return `${premio.porcentaje ?? 0}% de descuento`;
}

export function esIconoLealtadValido(valor: string): boolean {
  return LEALTAD_ICONOS.some((icono) => icono.id === valor);
}

export function primerNombreCliente(nombre: string | null): string {
  if (!nombre) {
    return "Cliente";
  }
  return primerNombre(nombre);
}

export interface ConfigLealtadValidable {
  activa: boolean;
  metaCortes: number;
  premioTipo: LealtadPremioTipo;
  premioServicioId: string | null;
  premioPorcentaje: number | null;
  premioTexto: string | null;
  serviciosCuentan: LealtadServiciosCuentan;
  serviciosIds: readonly string[];
  colorTarjeta: string;
  iconoSello: string;
}

export type ValidacionConfigLealtad =
  | { ok: true }
  | { ok: false; code: "DATOS_INVALIDOS"; error: string };

/**
 * Reglas puras de la configuración de lealtad (las mismas que validan el
 * servidor y los checks de la tabla): meta 2–50, premio coherente según su
 * tipo, texto de máximo 80, color hex, icono de la lista cerrada y, cuando
 * cuentan servicios seleccionados, al menos uno elegido.
 */
export function validarConfigLealtad(
  config: ConfigLealtadValidable,
): ValidacionConfigLealtad {
  const invalido = (error: string): ValidacionConfigLealtad => ({
    ok: false,
    code: "DATOS_INVALIDOS",
    error,
  });

  if (
    !Number.isInteger(config.metaCortes) ||
    config.metaCortes < 2 ||
    config.metaCortes > 50
  ) {
    return invalido("La meta debe ser un número entero entre 2 y 50 cortes.");
  }

  if (config.premioTipo === "servicio_gratis") {
    if (!config.premioServicioId || config.premioPorcentaje !== null) {
      return invalido("Elige el servicio gratis del premio.");
    }
  } else if (
    config.premioServicioId !== null ||
    config.premioPorcentaje === null ||
    !Number.isInteger(config.premioPorcentaje) ||
    config.premioPorcentaje < 1 ||
    config.premioPorcentaje > 100
  ) {
    return invalido("El descuento debe ser un porcentaje entero entre 1 y 100.");
  }

  if ((config.premioTexto?.trim() ?? "").length > 80) {
    return invalido("El texto del premio admite máximo 80 caracteres.");
  }

  if (config.serviciosCuentan === "seleccionados" && config.serviciosIds.length === 0) {
    return invalido("Elige al menos un servicio que cuente sellos.");
  }

  if (!esHexValido(config.colorTarjeta)) {
    return invalido("El color de la tarjeta debe ser un hex de 6 dígitos.");
  }

  if (!esIconoLealtadValido(config.iconoSello)) {
    return invalido("Elige un icono de sello de la lista.");
  }

  return { ok: true };
}
