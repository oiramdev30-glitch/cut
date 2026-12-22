export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
export const MAX_LOGO_DIMENSION = 4096;

export type LogoExtension = "png" | "jpg" | "webp";
export type LogoMime = "image/png" | "image/jpeg" | "image/webp";

export type ImagenFirmada =
  | {
      ok: true;
      tipo: "png" | "jpeg" | "webp";
      extension: LogoExtension;
      mime: LogoMime;
      width: number;
      height: number;
    }
  | { ok: false; code: "TIPO_INVALIDO" | "DIMENSIONES_INVALIDAS" };

export type LogoValidado =
  | {
      ok: true;
      extension: LogoExtension;
      mime: LogoMime;
      width: number;
      height: number;
      bytes: Uint8Array;
    }
  | {
      ok: false;
      code:
        | "ARCHIVO_INVALIDO"
        | "ARCHIVO_MUY_GRANDE"
        | "TIPO_INVALIDO"
        | "DIMENSIONES_INVALIDAS";
    };

function leerU16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function leerU32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function leerU32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function esPng(bytes: Uint8Array): boolean {
  const firma = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return firma.every((valor, index) => bytes[index] === valor);
}

function dimensionesPng(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24 || !esPng(bytes)) {
    return null;
  }

  return {
    width: leerU32BE(bytes, 16),
    height: leerU32BE(bytes, 20),
  };
}

const JPEG_SOF = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function dimensionesJpeg(
  bytes: Uint8Array
): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return null;
  }

  let offset = 2;

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }

    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }

    if (offset >= bytes.length) {
      return null;
    }

    const marcador = bytes[offset];
    offset += 1;

    if (marcador === 0xd9 || marcador === 0xda) {
      return null;
    }

    if (
      (marcador >= 0xd0 && marcador <= 0xd7) ||
      marcador === 0x01 ||
      marcador === 0xd8
    ) {
      continue;
    }

    if (offset + 1 >= bytes.length) {
      return null;
    }

    const longitud = leerU16BE(bytes, offset);
    if (longitud < 2 || offset + longitud > bytes.length) {
      return null;
    }

    if (JPEG_SOF.has(marcador)) {
      if (longitud < 7) {
        return null;
      }

      return {
        height: leerU16BE(bytes, offset + 3),
        width: leerU16BE(bytes, offset + 5),
      };
    }

    offset += longitud;
  }

  return null;
}

function esWebp(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 16 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

function dimensionesWebp(
  bytes: Uint8Array
): { width: number; height: number } | null {
  if (!esWebp(bytes)) {
    return null;
  }

  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);

  if (chunk === "VP8 ") {
    if (bytes.length < 30) {
      return null;
    }

    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) {
      return null;
    }

    return {
      width: leerU16BE(bytes, 26) & 0x3fff,
      height: leerU16BE(bytes, 28) & 0x3fff,
    };
  }

  if (chunk === "VP8L") {
    if (bytes.length < 25 || bytes[20] !== 0x2f) {
      return null;
    }

    const bits = leerU32LE(bytes, 21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >>> 14) & 0x3fff) + 1,
    };
  }

  if (chunk === "VP8X") {
    if (bytes.length < 30) {
      return null;
    }

    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    return { width, height };
  }

  return null;
}

function dimensionesValidas(width: number, height: number): boolean {
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    return false;
  }

  if (width < 1 || height < 1) {
    return false;
  }

  return width <= MAX_LOGO_DIMENSION && height <= MAX_LOGO_DIMENSION;
}

export function detectarImagen(bytes: Uint8Array): ImagenFirmada {
  let tipo: "png" | "jpeg" | "webp" | null = null;
  let dimensiones: { width: number; height: number } | null = null;

  if (bytes.length >= 8 && esPng(bytes)) {
    tipo = "png";
    dimensiones = dimensionesPng(bytes);
  } else if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    tipo = "jpeg";
    dimensiones = dimensionesJpeg(bytes);
  } else if (esWebp(bytes)) {
    tipo = "webp";
    dimensiones = dimensionesWebp(bytes);
  }

  if (!tipo || !dimensiones) {
    return { ok: false, code: "TIPO_INVALIDO" };
  }

  if (!dimensionesValidas(dimensiones.width, dimensiones.height)) {
    return { ok: false, code: "DIMENSIONES_INVALIDAS" };
  }

  if (tipo === "png") {
    return {
      ok: true,
      tipo,
      extension: "png",
      mime: "image/png",
      ...dimensiones,
    };
  }

  if (tipo === "jpeg") {
    return {
      ok: true,
      tipo,
      extension: "jpg",
      mime: "image/jpeg",
      ...dimensiones,
    };
  }

  return {
    ok: true,
    tipo,
    extension: "webp",
    mime: "image/webp",
    ...dimensiones,
  };
}

export function validarLogo(bytes: Uint8Array): LogoValidado {
  if (bytes.byteLength === 0) {
    return { ok: false, code: "ARCHIVO_INVALIDO" };
  }

  if (bytes.byteLength > MAX_LOGO_BYTES) {
    return { ok: false, code: "ARCHIVO_MUY_GRANDE" };
  }

  const imagen = detectarImagen(bytes);
  if (!imagen.ok) {
    return imagen;
  }

  return {
    ok: true,
    extension: imagen.extension,
    mime: imagen.mime,
    width: imagen.width,
    height: imagen.height,
    bytes,
  };
}
