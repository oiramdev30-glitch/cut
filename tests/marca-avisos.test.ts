import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { avisos, barberiaModulos, barberias } from "../src/db/schema";
import { avisoVigente, rangoAvisoLocal } from "../src/lib/avisos";
import {
  MAX_LOGO_BYTES,
  detectarImagen,
  validarLogo,
} from "../src/lib/image-upload";
import {
  esRutaLogoDeBarberia,
  logoPublicUrl,
} from "../src/lib/logo-url";
import {
  COLOR_FONDO_OSCURO,
  contraste,
  normalizarInstagram,
  temaAcento,
  validarColorAcento,
} from "../src/lib/marca";
import { moduloActivo } from "../src/lib/modulos";
import {
  actualizarAviso,
  alternarAvisoActivo,
  crearAviso,
  eliminarAviso,
} from "../src/server/actions/avisos";
import {
  actualizarMarca,
  quitarLogo,
  subirLogo,
  type StorageLogo,
} from "../src/server/actions/marca";
import {
  listAvisosPanel,
  listAvisosVigentes,
} from "../src/server/queries/avisos";
import {
  BARBERIA_A,
  BARBERIA_B,
  seedServerFixtures,
} from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_B,
  CONTEXTO_BARBERO_A,
} from "./helpers/panel-context";
import { testClient, testDb as db, truncateAll } from "./helpers/test-db";

function pngBytes(width = 64, height = 64): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x00, 0x00, 0x00, 0x0d], 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

function jpegBytes(width = 64, height = 64): Uint8Array {
  const bytes = new Uint8Array(21);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xc0;
  bytes[4] = 0x00;
  bytes[5] = 0x11;
  bytes[6] = 0x08;
  bytes[7] = (height >> 8) & 0xff;
  bytes[8] = height & 0xff;
  bytes[9] = (width >> 8) & 0xff;
  bytes[10] = width & 0xff;
  return bytes;
}

function webpBytes(width = 64, height = 64): Uint8Array {
  const bytes = new Uint8Array(30);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0);
  bytes.set([0x57, 0x45, 0x42, 0x50], 8);
  bytes.set([0x56, 0x50, 0x38, 0x58], 12);
  const w = width - 1;
  const h = height - 1;
  bytes[24] = w & 0xff;
  bytes[25] = (w >> 8) & 0xff;
  bytes[26] = (w >> 16) & 0xff;
  bytes[27] = h & 0xff;
  bytes[28] = (h >> 8) & 0xff;
  bytes[29] = (h >> 16) & 0xff;
  return bytes;
}

interface SimulatedStorage extends StorageLogo {
  uploaded: Array<{ path: string; bytes: Uint8Array; contentType: string }>;
  removed: string[];
}

function simulatedStorage(options?: {
  uploadOk?: boolean;
  removeOk?: boolean;
}): SimulatedStorage {
  const uploaded: SimulatedStorage["uploaded"] = [];
  const removed: string[] = [];

  return {
    uploaded,
    removed,
    async upload(path, bytes, contentType) {
      if (options?.uploadOk === false) {
        return { ok: false };
      }
      uploaded.push({ path, bytes, contentType });
      return { ok: true };
    },
    async remove(path) {
      if (options?.removeOk === false) {
        return { ok: false };
      }
      removed.push(path);
      return { ok: true };
    },
  };
}

async function getBarberia(id: string) {
  const [row] = await db
    .select()
    .from(barberias)
    .where(eq(barberias.id, id));
  return row;
}

async function crearAvisoOk(
  input: Omit<Parameters<typeof crearAviso>[0], "context">
): Promise<string> {
  const result = await crearAviso({ context: CONTEXTO_A, ...input }, db);
  if (!result.ok) {
    throw new Error(`No se pudo crear el aviso: ${result.code}`);
  }
  return result.avisoId;
}

beforeEach(async () => {
  await truncateAll();
  await seedServerFixtures();
});

afterAll(async () => {
  await testClient.end();
});

describe("marca de la barbería", () => {
  it("actualiza color, descripción e Instagram normalizados", async () => {
    const result = await actualizarMarca(
      {
        context: CONTEXTO_A,
        colorAcento: "#34D399",
        descripcion: "  Corte clásico y barba  ",
        instagram: "@barberia_a",
      },
      db
    );

    expect(result).toEqual({ ok: true });

    const [a, b] = await Promise.all([
      getBarberia(BARBERIA_A),
      getBarberia(BARBERIA_B),
    ]);

    expect(a).toMatchObject({
      colorAcento: "#34d399",
      descripcion: "Corte clásico y barba",
      instagram: "https://instagram.com/barberia_a",
    });
    expect(b).toMatchObject({
      colorAcento: null,
      descripcion: null,
      instagram: null,
    });
  });

  it("limpia los campos opcionales y acepta una URL de Instagram válida", async () => {
    expect(
      await actualizarMarca(
        {
          context: CONTEXTO_A,
          colorAcento: "#fbbf24",
          descripcion: "Descripción",
          instagram: "https://www.instagram.com/barberia_a/",
        },
        db
      )
    ).toEqual({ ok: true });

    expect(
      await actualizarMarca(
        {
          context: CONTEXTO_A,
          colorAcento: "",
          descripcion: "   ",
          instagram: "",
        },
        db
      )
    ).toEqual({ ok: true });

    expect(await getBarberia(BARBERIA_A)).toMatchObject({
      colorAcento: null,
      descripcion: null,
      instagram: null,
    });
  });

  it("rechaza colores inválidos y de bajo contraste", async () => {
    expect(
      await actualizarMarca(
        { context: CONTEXTO_A, colorAcento: "azul" },
        db
      )
    ).toEqual({ ok: false, code: "COLOR_INVALIDO" });

    expect(
      await actualizarMarca(
        { context: CONTEXTO_A, colorAcento: "#12345" },
        db
      )
    ).toEqual({ ok: false, code: "COLOR_INVALIDO" });

    expect(
      await actualizarMarca(
        { context: CONTEXTO_A, colorAcento: "#000000" },
        db
      )
    ).toEqual({ ok: false, code: "CONTRASTE_BAJO" });

    expect(
      await actualizarMarca(
        { context: CONTEXTO_A, colorAcento: "#333333" },
        db
      )
    ).toEqual({ ok: false, code: "CONTRASTE_BAJO" });

    expect(await getBarberia(BARBERIA_A)).toMatchObject({
      colorAcento: null,
    });
  });

  it("rechaza descripciones largas e Instagram inválidos", async () => {
    expect(
      await actualizarMarca(
        { context: CONTEXTO_A, descripcion: "a".repeat(281) },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    for (const instagram of [
      "http://instagram.com/barberia",
      "https://evil.com/barberia",
      "https://instagram.com/barberia?tab=posts",
      "https://instagram.com/barberia/fotos",
      "@barberia..a",
      "@barberia.",
    ]) {
      expect(
        await actualizarMarca({ context: CONTEXTO_A, instagram }, db)
      ).toEqual({ ok: false, code: "INSTAGRAM_INVALIDO" });
    }
  });

  it("aísla la marca por barbería y solo permite al dueño", async () => {
    expect(
      await actualizarMarca(
        { context: CONTEXTO_B, descripcion: "Solo B" },
        db
      )
    ).toEqual({ ok: true });

    expect(await getBarberia(BARBERIA_A)).toMatchObject({
      descripcion: null,
    });
    expect(await getBarberia(BARBERIA_B)).toMatchObject({
      descripcion: "Solo B",
    });

    expect(
      await actualizarMarca(
        { context: CONTEXTO_BARBERO_A, descripcion: "No debería" },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(await getBarberia(BARBERIA_A)).toMatchObject({
      descripcion: null,
    });
  });
});

describe("validación y almacenamiento del logo", () => {
  it("detecta imágenes reales por firma y dimensiones", () => {
    expect(detectarImagen(pngBytes(120, 80))).toMatchObject({
      ok: true,
      tipo: "png",
      extension: "png",
      mime: "image/png",
      width: 120,
      height: 80,
    });
    expect(detectarImagen(jpegBytes(200, 100))).toMatchObject({
      ok: true,
      tipo: "jpeg",
      extension: "jpg",
      mime: "image/jpeg",
      width: 200,
      height: 100,
    });
    expect(detectarImagen(webpBytes(300, 150))).toMatchObject({
      ok: true,
      tipo: "webp",
      extension: "webp",
      mime: "image/webp",
      width: 300,
      height: 150,
    });
  });

  it("rechaza archivos falsos, SVG, vacíos, grandes y con dimensiones raras", () => {
    const svg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    );

    expect(validarLogo(svg)).toEqual({ ok: false, code: "TIPO_INVALIDO" });
    expect(validarLogo(new Uint8Array())).toEqual({
      ok: false,
      code: "ARCHIVO_INVALIDO",
    });
    expect(validarLogo(pngBytes(5000, 100))).toEqual({
      ok: false,
      code: "DIMENSIONES_INVALIDAS",
    });
    expect(validarLogo(pngBytes(0, 100))).toEqual({
      ok: false,
      code: "DIMENSIONES_INVALIDAS",
    });
    expect(
      validarLogo(new Uint8Array(MAX_LOGO_BYTES + 1))
    ).toEqual({ ok: false, code: "ARCHIVO_MUY_GRANDE" });
    expect(
      validarLogo(new TextEncoder().encode("esto no es una imagen"))
    ).toEqual({ ok: false, code: "TIPO_INVALIDO" });

    // Firma PNG incompleta: no basta con los primeros bytes.
    const firmaFalsa = new Uint8Array(8);
    firmaFalsa.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    expect(validarLogo(firmaFalsa)).toEqual({
      ok: false,
      code: "TIPO_INVALIDO",
    });
  });

  it("sube el logo con nombre generado y asigna solo a su barbería", async () => {
    const storage = simulatedStorage();
    const bytes = pngBytes(128, 128);

    const result = await subirLogo(
      { context: CONTEXTO_A, bytes, storage },
      db
    );

    if (!result.ok) {
      throw new Error(`Se esperaba éxito, se recibió ${result.code}`);
    }

    expect(result.logoPath).toMatch(
      new RegExp(`^${BARBERIA_A}/[0-9a-f-]{36}\\.png$`)
    );
    expect(storage.uploaded).toHaveLength(1);
    expect(storage.uploaded[0]?.path).toBe(result.logoPath);
    expect(storage.uploaded[0]?.contentType).toBe("image/png");
    expect(storage.uploaded[0]?.bytes).toEqual(bytes);

    const [a, b] = await Promise.all([
      getBarberia(BARBERIA_A),
      getBarberia(BARBERIA_B),
    ]);
    expect(a?.logoPath).toBe(result.logoPath);
    expect(b?.logoPath).toBeNull();
  });

  it("al reemplazar el logo borra el anterior", async () => {
    const storage = simulatedStorage();

    const primero = await subirLogo(
      { context: CONTEXTO_A, bytes: pngBytes(), storage },
      db
    );
    const segundo = await subirLogo(
      { context: CONTEXTO_A, bytes: jpegBytes(), storage },
      db
    );

    if (!primero.ok || !segundo.ok) {
      throw new Error("Se esperaba éxito al subir ambos logos");
    }

    expect(segundo.logoPath).not.toBe(primero.logoPath);
    expect(segundo.logoPath).toMatch(
      new RegExp(`^${BARBERIA_A}/[0-9a-f-]{36}\\.jpg$`)
    );
    expect(storage.removed).toEqual([primero.logoPath]);
    expect((await getBarberia(BARBERIA_A))?.logoPath).toBe(segundo.logoPath);
  });

  it("quita el logo actual y tolera no tener logo", async () => {
    const storage = simulatedStorage();

    const sinLogo = await quitarLogo(
      { context: CONTEXTO_A, storage },
      db
    );
    expect(sinLogo).toEqual({ ok: true, logoPath: null });
    expect(storage.removed).toEqual([]);

    const subido = await subirLogo(
      { context: CONTEXTO_A, bytes: webpBytes(), storage },
      db
    );
    if (!subido.ok) {
      throw new Error(`Se esperaba éxito, se recibió ${subido.code}`);
    }

    const quitado = await quitarLogo(
      { context: CONTEXTO_A, storage },
      db
    );
    expect(quitado).toEqual({ ok: true, logoPath: null });
    expect(storage.removed).toEqual([subido.logoPath]);
    expect((await getBarberia(BARBERIA_A))?.logoPath).toBeNull();
  });

  it("no permite que un barbero suba o quite logos ni asigna logos ajenos", async () => {
    const storage = simulatedStorage();

    expect(
      await subirLogo(
        { context: CONTEXTO_BARBERO_A, bytes: pngBytes(), storage },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await quitarLogo({ context: CONTEXTO_BARBERO_A, storage }, db)
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
    expect(storage.uploaded).toEqual([]);
    expect(storage.removed).toEqual([]);

    await db
      .update(barberias)
      .set({ logoPath: `${BARBERIA_B}/logo-b.png` })
      .where(eq(barberias.id, BARBERIA_B));

    const subido = await subirLogo(
      { context: CONTEXTO_A, bytes: pngBytes(), storage },
      db
    );
    if (!subido.ok || !subido.logoPath) {
      throw new Error("Se esperaba éxito con una ruta de logo");
    }
    expect(esRutaLogoDeBarberia(subido.logoPath, BARBERIA_A)).toBe(true);
    expect(esRutaLogoDeBarberia(subido.logoPath, BARBERIA_B)).toBe(false);
    expect((await getBarberia(BARBERIA_B))?.logoPath).toBe(
      `${BARBERIA_B}/logo-b.png`
    );

    // Aunque el registro de A apunte a una ruta de B, no se borra el logo de B.
    await db
      .update(barberias)
      .set({ logoPath: `${BARBERIA_B}/logo-b.png` })
      .where(eq(barberias.id, BARBERIA_A));
    const quitado = await quitarLogo(
      { context: CONTEXTO_A, storage },
      db
    );
    expect(quitado).toEqual({ ok: false, code: "NO_ENCONTRADO" });
    expect(storage.removed).not.toContain(`${BARBERIA_B}/logo-b.png`);
    expect((await getBarberia(BARBERIA_B))?.logoPath).toBe(
      `${BARBERIA_B}/logo-b.png`
    );
  });

  it("propaga errores de almacenamiento sin modificar la base", async () => {
    const storage = simulatedStorage({ uploadOk: false });
    const result = await subirLogo(
      { context: CONTEXTO_A, bytes: pngBytes(), storage },
      db
    );
    expect(result).toEqual({ ok: false, code: "ALMACENAMIENTO_ERROR" });
    expect((await getBarberia(BARBERIA_A))?.logoPath).toBeNull();
  });
});

describe("helpers de marca y URLs", () => {
  it("valida contraste y calcula variables CSS de acento", () => {
    expect(validarColorAcento("#2563eb")).toEqual({
      ok: true,
      color: "#2563eb",
    });
    expect(validarColorAcento("#000000")).toEqual({
      ok: false,
      code: "CONTRASTE_BAJO",
    });
    expect(validarColorAcento("nope")).toEqual({
      ok: false,
      code: "COLOR_INVALIDO",
    });
    expect(
      contraste("#2563eb", COLOR_FONDO_OSCURO)
    ).toBeGreaterThanOrEqual(3);

    expect(temaAcento(null)).toBeNull();
    expect(temaAcento("no-es-color")).toBeNull();
    const tema = temaAcento("#22d3ee");
    expect(tema).not.toBeNull();
    expect(tema?.["--brand"]).toBe("#22d3ee");
    expect(tema?.["--brand-bright"]).toMatch(/^#[0-9a-f]{6}$/);
    expect(tema?.["--brand-muted"]).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("normaliza Instagram y construye URLs públicas de logos", () => {
    expect(normalizarInstagram("@barberia_1")).toEqual({
      ok: true,
      href: "https://instagram.com/barberia_1",
      usuario: "barberia_1",
    });
    expect(normalizarInstagram("https://instagram.com/barberia_1")).toEqual({
      ok: true,
      href: "https://instagram.com/barberia_1",
      usuario: "barberia_1",
    });
    expect(normalizarInstagram("https://instagram.com.evil.com/x")).toEqual({
      ok: false,
      code: "INSTAGRAM_INVALIDO",
    });

    expect(
      logoPublicUrl(`${BARBERIA_A}/archivo.png`, "https://proj.supabase.co/")
    ).toBe(
      `https://proj.supabase.co/storage/v1/object/public/logos/${BARBERIA_A}/archivo.png`
    );
    expect(logoPublicUrl(null, "https://proj.supabase.co")).toBeNull();
    expect(logoPublicUrl("a/b.png", null)).toBeNull();
  });
});

describe("avisos del panel y página pública", () => {
  it("crea avisos con rango de fechas en la zona horaria de la barbería", async () => {
    const avisoId = await crearAvisoOk({
      texto: "  Cerramos el lunes  ",
      tipo: "importante",
      inicioFecha: "2026-03-10",
      finFecha: "2026-03-12",
    });

    const [aviso] = await db
      .select()
      .from(avisos)
      .where(eq(avisos.id, avisoId));

    expect(aviso).toMatchObject({
      barberiaId: BARBERIA_A,
      texto: "Cerramos el lunes",
      tipo: "importante",
      activo: true,
    });
    expect(new Date(aviso.inicioAt ?? "").toISOString()).toBe(
      "2026-03-10T06:00:00.000Z"
    );
    expect(new Date(aviso.finAt ?? "").toISOString()).toBe(
      "2026-03-13T05:59:59.999Z"
    );
  });

  it("usa la zona horaria configurada de la barbería", async () => {
    await db
      .update(barberias)
      .set({ timezone: "America/Tijuana" })
      .where(eq(barberias.id, BARBERIA_A));

    const avisoId = await crearAvisoOk({
      texto: "Aviso de Tijuana",
      tipo: "info",
      inicioFecha: "2026-01-15",
      finFecha: "2026-01-15",
    });

    const [aviso] = await db
      .select()
      .from(avisos)
      .where(eq(avisos.id, avisoId));

    expect(new Date(aviso.inicioAt ?? "").toISOString()).toBe(
      "2026-01-15T08:00:00.000Z"
    );
    expect(new Date(aviso.finAt ?? "").toISOString()).toBe(
      "2026-01-16T07:59:59.999Z"
    );
  });

  it("valida texto, fechas y tipo de aviso", async () => {
    expect(
      await crearAviso(
        { context: CONTEXTO_A, texto: "   ", tipo: "info" },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await crearAviso(
        { context: CONTEXTO_A, texto: "a".repeat(201), tipo: "info" },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await crearAviso(
        {
          context: CONTEXTO_A,
          texto: "Fechas al revés",
          tipo: "info",
          inicioFecha: "2026-03-12",
          finFecha: "2026-03-10",
        },
        db
      )
    ).toEqual({ ok: false, code: "FECHAS_INVALIDAS" });

    expect(
      await crearAviso(
        {
          context: CONTEXTO_A,
          texto: "Fecha imposible",
          tipo: "info",
          inicioFecha: "2026-02-30",
        },
        db
      )
    ).toEqual({ ok: false, code: "DATOS_INVALIDOS" });

    expect(
      await crearAviso(
        {
          context: CONTEXTO_BARBERO_A,
          texto: "No autorizado",
          tipo: "info",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("actualiza, activa/desactiva y elimina avisos solo dentro de su tenant", async () => {
    const avisoA = await crearAvisoOk({
      texto: "Aviso A",
      tipo: "info",
    });
    const avisoB = await crearAviso(
      { context: CONTEXTO_B, texto: "Aviso B", tipo: "info" },
      db
    );
    if (!avisoB.ok) {
      throw new Error("No se pudo crear el aviso de B");
    }

    const actualizado = await actualizarAviso(
      {
        context: CONTEXTO_A,
        avisoId: avisoA,
        texto: "Aviso A actualizado",
        tipo: "importante",
        inicioFecha: "2026-03-01",
        finFecha: "2026-03-02",
      },
      db
    );
    expect(actualizado).toEqual({ ok: true, avisoId: avisoA });

    const [filaA] = await db
      .select()
      .from(avisos)
      .where(eq(avisos.id, avisoA));
    expect(filaA).toMatchObject({
      texto: "Aviso A actualizado",
      tipo: "importante",
    });

    // A no puede tocar avisos de B.
    expect(
      await actualizarAviso(
        {
          context: CONTEXTO_A,
          avisoId: avisoB.avisoId,
          texto: "Intruso",
          tipo: "info",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await alternarAvisoActivo(
        { context: CONTEXTO_A, avisoId: avisoB.avisoId },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    expect(
      await eliminarAviso(
        { context: CONTEXTO_A, avisoId: avisoB.avisoId },
        db
      )
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });

    const [filaB] = await db
      .select()
      .from(avisos)
      .where(eq(avisos.id, avisoB.avisoId));
    expect(filaB).toMatchObject({
      texto: "Aviso B",
      activo: true,
    });

    // Activar/desactivar y eliminar el propio.
    const desactivado = await alternarAvisoActivo(
      { context: CONTEXTO_A, avisoId: avisoA },
      db
    );
    expect(desactivado).toEqual({ ok: true, avisoId: avisoA, activo: false });

    const reactivado = await alternarAvisoActivo(
      { context: CONTEXTO_A, avisoId: avisoA },
      db
    );
    expect(reactivado).toEqual({ ok: true, avisoId: avisoA, activo: true });

    expect(
      await eliminarAviso({ context: CONTEXTO_A, avisoId: avisoA }, db)
    ).toEqual({ ok: true, avisoId: avisoA });

    expect(
      await eliminarAviso({ context: CONTEXTO_A, avisoId: avisoA }, db)
    ).toEqual({ ok: false, code: "NO_ENCONTRADO" });
  });

  it("rechaza escrituras de barbero en avisos", async () => {
    const avisoId = await crearAvisoOk({
      texto: "Aviso del dueño",
      tipo: "info",
    });

    expect(
      await crearAviso(
        { context: CONTEXTO_BARBERO_A, texto: "Barbero", tipo: "info" },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await actualizarAviso(
        {
          context: CONTEXTO_BARBERO_A,
          avisoId,
          texto: "Barbero",
          tipo: "info",
        },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await alternarAvisoActivo(
        { context: CONTEXTO_BARBERO_A, avisoId },
        db
      )
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });

    expect(
      await eliminarAviso({ context: CONTEXTO_BARBERO_A, avisoId }, db)
    ).toEqual({ ok: false, code: "NO_AUTORIZADO" });
  });

  it("lista solo avisos activos y vigentes en el rango local, con importantes primero", async () => {
    const siempre = await crearAvisoOk({
      texto: "Siempre activo",
      tipo: "info",
    });
    const delDia = await crearAvisoOk({
      texto: "Importante del día",
      tipo: "importante",
      inicioFecha: "2026-03-10",
      finFecha: "2026-03-10",
    });
    const futuro = await crearAvisoOk({
      texto: "Futuro",
      tipo: "info",
      inicioFecha: "2026-03-11",
      finFecha: "2026-03-12",
    });
    const inactivo = await crearAvisoOk({
      texto: "Inactivo",
      tipo: "info",
    });
    await alternarAvisoActivo(
      { context: CONTEXTO_A, avisoId: inactivo },
      db
    );

    const avisoB = await crearAviso(
      { context: CONTEXTO_B, texto: "De otra barbería", tipo: "info" },
      db
    );
    if (!avisoB.ok) {
      throw new Error("No se pudo crear el aviso de B");
    }

    const panelA = await listAvisosPanel(BARBERIA_A, db);
    expect(panelA.map((item) => item.id).sort()).toEqual(
      [siempre, delDia, futuro, inactivo].sort()
    );

    const enMedio = await listAvisosVigentes(
      BARBERIA_A,
      db,
      new Date("2026-03-10T12:00:00.000Z")
    );
    expect(enMedio.map((item) => item.id)).toEqual([delDia, siempre]);

    const antesDelInicio = await listAvisosVigentes(
      BARBERIA_A,
      db,
      new Date("2026-03-10T05:59:59.999Z")
    );
    expect(antesDelInicio.map((item) => item.id)).toEqual([siempre]);

    const alInicio = await listAvisosVigentes(
      BARBERIA_A,
      db,
      new Date("2026-03-10T06:00:00.000Z")
    );
    expect(alInicio.map((item) => item.id)).toEqual([delDia, siempre]);

    const alFin = await listAvisosVigentes(
      BARBERIA_A,
      db,
      new Date("2026-03-11T05:59:59.999Z")
    );
    expect(alFin.map((item) => item.id)).toEqual([delDia, siempre]);

    const despuesDelFin = await listAvisosVigentes(
      BARBERIA_A,
      db,
      new Date("2026-03-11T06:00:00.000Z")
    );
    // El aviso del día ya terminó y el futuro empieza justo a las 00:00 locales.
    expect(despuesDelFin.map((item) => item.id).sort()).toEqual(
      [futuro, siempre].sort()
    );

    expect(avisoVigente(
      {
        activo: true,
        inicioAt: "2026-03-10T06:00:00.000Z",
        finAt: "2026-03-11T05:59:59.999Z",
      },
      new Date("2026-03-10T12:00:00.000Z")
    )).toBe(true);
    expect(avisoVigente(
      {
        activo: false,
        inicioAt: null,
        finAt: null,
      },
      new Date("2026-03-10T12:00:00.000Z")
    )).toBe(false);

    // El aviso de B no aparece en consultas de A.
    const [avisoBRow] = await db
      .select()
      .from(avisos)
      .where(eq(avisos.id, avisoB.avisoId));
    expect(avisoBRow.barberiaId).toBe(BARBERIA_B);
  });

  it("convierte rangos locales a UTC respetando la zona horaria", () => {
    expect(
      rangoAvisoLocal({
        inicioFecha: "2026-03-10",
        finFecha: "2026-03-10",
        timezone: "America/Mexico_City",
      })
    ).toEqual({
      ok: true,
      inicioAt: "2026-03-10T06:00:00.000Z",
      finAt: "2026-03-11T05:59:59.999Z",
    });

    expect(
      rangoAvisoLocal({
        inicioFecha: "2026-03-12",
        finFecha: "2026-03-10",
        timezone: "America/Mexico_City",
      })
    ).toEqual({ ok: false, code: "FECHAS_INVALIDAS" });

    expect(
      rangoAvisoLocal({ timezone: "America/Mexico_City" })
    ).toEqual({ ok: true, inicioAt: null, finAt: null });
  });
});

describe("módulos de barbería", () => {
  it("moduloActivo devuelve true solo si existe y está activo", () => {
    expect(
      moduloActivo(
        [
          { modulo: "lealtad", activo: true },
          { modulo: "precios_temporales", activo: false },
        ],
        "lealtad"
      )
    ).toBe(true);
    expect(
      moduloActivo(
        [{ modulo: "precios_temporales", activo: false }],
        "precios_temporales"
      )
    ).toBe(false);
    expect(moduloActivo([], "lealtad")).toBe(false);
    expect(
      moduloActivo([{ modulo: "otro", activo: true }], "lealtad")
    ).toBe(false);
  });

  it("guarda los módulos por barbería con llave compuesta", async () => {
    await db.insert(barberiaModulos).values([
      { barberiaId: BARBERIA_A, modulo: "lealtad", activo: true },
      { barberiaId: BARBERIA_A, modulo: "precios", activo: false },
      { barberiaId: BARBERIA_B, modulo: "lealtad", activo: false },
    ]);

    const filasA = await db
      .select()
      .from(barberiaModulos)
      .where(eq(barberiaModulos.barberiaId, BARBERIA_A));

    expect(moduloActivo(filasA, "lealtad")).toBe(true);
    expect(moduloActivo(filasA, "precios")).toBe(false);

    const filasB = await db
      .select()
      .from(barberiaModulos)
      .where(eq(barberiaModulos.barberiaId, BARBERIA_B));
    expect(moduloActivo(filasB, "lealtad")).toBe(false);

    await expect(
      db
        .insert(barberiaModulos)
        .values({ barberiaId: BARBERIA_A, modulo: "lealtad", activo: false })
    ).rejects.toThrow();
  });
});

describe("consultas de avisos", () => {
  it("orderBy importante primero en listAvisosVigentes", async () => {
    await crearAvisoOk({ texto: "Info", tipo: "info" });
    await crearAvisoOk({ texto: "Importante", tipo: "importante" });

    const vigentes = await listAvisosVigentes(BARBERIA_A, db, new Date());
    expect(vigentes.map((aviso) => aviso.tipo)).toEqual([
      "importante",
      "info",
    ]);
  });
});
