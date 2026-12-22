export const COLOR_FONDO_OSCURO = "#0b0c0e";
export const CONTRASTE_MINIMO = 3;

export interface ColorSugerido {
  nombre: string;
  hex: string;
}

export const PALETA_SUGERIDA: readonly ColorSugerido[] = [
  { nombre: "Azul cobalto", hex: "#2563eb" },
  { nombre: "Carmesí", hex: "#fb7185" },
  { nombre: "Esmeralda", hex: "#34d399" },
  { nombre: "Ámbar", hex: "#fbbf24" },
  { nombre: "Violeta", hex: "#a78bfa" },
  { nombre: "Cian", hex: "#22d3ee" },
];

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

export function esHexValido(value: string): boolean {
  return HEX_REGEX.test(value);
}

export function normalizarHex(value: string): string {
  return value.toLowerCase();
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): Rgb | null {
  if (!esHexValido(hex)) {
    return null;
  }

  const value = hex.slice(1);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function canalLineal(canal: number): number {
  const normalizado = canal / 255;
  return normalizado <= 0.03928
    ? normalizado / 12.92
    : ((normalizado + 0.055) / 1.055) ** 2.4;
}

export function luminanciaRelativa(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return null;
  }

  return (
    0.2126 * canalLineal(rgb.r) +
    0.7152 * canalLineal(rgb.g) +
    0.0722 * canalLineal(rgb.b)
  );
}

export function contraste(
  hexA: string,
  hexB: string = COLOR_FONDO_OSCURO
): number | null {
  const a = luminanciaRelativa(hexA);
  const b = luminanciaRelativa(hexB);

  if (a === null || b === null) {
    return null;
  }

  const claro = Math.max(a, b);
  const oscuro = Math.min(a, b);
  return (claro + 0.05) / (oscuro + 0.05);
}

export type ColorAcentoResult =
  | { ok: true; color: string | null }
  | { ok: false; code: "COLOR_INVALIDO" | "CONTRASTE_BAJO" };

export function validarColorAcento(
  value: string | null | undefined
): ColorAcentoResult {
  const texto = value?.trim() ?? "";
  if (!texto) {
    return { ok: true, color: null };
  }

  if (!esHexValido(texto)) {
    return { ok: false, code: "COLOR_INVALIDO" };
  }

  const color = normalizarHex(texto);
  const ratio = contraste(color, COLOR_FONDO_OSCURO);
  if (ratio === null || ratio < CONTRASTE_MINIMO) {
    return { ok: false, code: "CONTRASTE_BAJO" };
  }

  return { ok: true, color };
}

function rgbToHex({ r, g, b }: Rgb): string {
  const parte = (valor: number) =>
    Math.max(0, Math.min(255, Math.round(valor)))
      .toString(16)
      .padStart(2, "0");

  return `#${parte(r)}${parte(g)}${parte(b)}`;
}

function mezclarHex(hex: string, objetivo: string, peso: number): string {
  const a = hexToRgb(hex);
  const b = hexToRgb(objetivo);
  if (!a || !b) {
    return hex;
  }

  return rgbToHex({
    r: a.r * (1 - peso) + b.r * peso,
    g: a.g * (1 - peso) + b.g * peso,
    b: a.b * (1 - peso) + b.b * peso,
  });
}

/**
 * Variables CSS para aplicar el acento de una barbería solo en su página
 * pública. Devuelve null si el color no es un hex válido.
 */
export function temaAcento(
  color: string | null | undefined
): Record<string, string> | null {
  const texto = color?.trim();
  if (!texto || !esHexValido(texto)) {
    return null;
  }

  const base = normalizarHex(texto);
  return {
    "--brand": base,
    "--brand-bright": mezclarHex(base, "#ffffff", 0.35),
    "--brand-muted": mezclarHex(base, COLOR_FONDO_OSCURO, 0.78),
  };
}

const INSTAGRAM_USER_REGEX = /^[A-Za-z0-9_](?:[A-Za-z0-9._]{0,28}[A-Za-z0-9_])?$/;

function usuarioInstagramValido(value: string): boolean {
  return (
    INSTAGRAM_USER_REGEX.test(value) &&
    !value.includes("..") &&
    !value.endsWith(".")
  );
}

export type InstagramResult =
  | { ok: true; href: string | null; usuario: string | null }
  | { ok: false; code: "INSTAGRAM_INVALIDO" };

export function normalizarInstagram(
  value: string | null | undefined
): InstagramResult {
  const texto = value?.trim() ?? "";
  if (!texto) {
    return { ok: true, href: null, usuario: null };
  }

  if (texto.startsWith("@")) {
    const usuario = texto.slice(1);
    if (!usuarioInstagramValido(usuario)) {
      return { ok: false, code: "INSTAGRAM_INVALIDO" };
    }

    return {
      ok: true,
      href: `https://instagram.com/${usuario}`,
      usuario,
    };
  }

  if (!texto.includes("://")) {
    if (!usuarioInstagramValido(texto)) {
      return { ok: false, code: "INSTAGRAM_INVALIDO" };
    }

    return {
      ok: true,
      href: `https://instagram.com/${texto}`,
      usuario: texto,
    };
  }

  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return { ok: false, code: "INSTAGRAM_INVALIDO" };
  }

  if (
    url.protocol !== "https:" ||
    (url.hostname !== "instagram.com" && url.hostname !== "www.instagram.com") ||
    url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    return { ok: false, code: "INSTAGRAM_INVALIDO" };
  }

  const segmentos = url.pathname.split("/").filter(Boolean);
  if (segmentos.length !== 1) {
    return { ok: false, code: "INSTAGRAM_INVALIDO" };
  }

  const usuario = segmentos[0];
  if (!usuarioInstagramValido(usuario)) {
    return { ok: false, code: "INSTAGRAM_INVALIDO" };
  }

  return {
    ok: true,
    href: `https://instagram.com/${usuario}`,
    usuario,
  };
}

export function usuarioInstagram(href: string | null | undefined): string | null {
  const resultado = normalizarInstagram(href);
  return resultado.ok ? resultado.usuario : null;
}
