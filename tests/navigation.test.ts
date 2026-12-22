import { describe, expect, it } from "vitest";

import {
  adminMobileNav,
  adminNavItems,
  esRutaActiva,
  hrefAgenda,
  panelMobileNav,
  panelNavItems,
} from "@/lib/navigation";

describe("navegación del panel", () => {
  it("muestra todas las secciones al dueño", () => {
    const items = panelNavItems(true);

    expect(items.map((item) => item.key)).toEqual([
      "inicio",
      "agenda",
      "servicios",
      "barberos",
      "horarios",
      "perfil",
      "marca",
      "avisos",
      "ajustes",
    ]);
  });

  it("oculta las secciones de gestión al barbero", () => {
    const items = panelNavItems(false);

    expect(items.map((item) => item.key)).toEqual([
      "inicio",
      "agenda",
      "horarios",
      "perfil",
    ]);
  });

  it("reparte la barra móvil del dueño entre principales y más", () => {
    const { primary, more } = panelMobileNav(true);

    expect(primary.map((item) => item.key)).toEqual([
      "inicio",
      "agenda",
      "servicios",
      "horarios",
    ]);
    expect(more.map((item) => item.key)).toEqual([
      "barberos",
      "perfil",
      "marca",
      "avisos",
      "ajustes",
    ]);
  });

  it("reparte la barra móvil del barbero entre principales y más", () => {
    const { primary, more } = panelMobileNav(false);

    expect(primary.map((item) => item.key)).toEqual([
      "inicio",
      "agenda",
      "horarios",
    ]);
    expect(more.map((item) => item.key)).toEqual(["perfil"]);
  });
});

describe("navegación del admin", () => {
  it("expone barberías y auditoría", () => {
    expect(adminNavItems().map((item) => item.href)).toEqual([
      "/admin",
      "/admin/auditoria",
    ]);
  });

  it("lleva ambas secciones a la barra móvil", () => {
    const { primary, more } = adminMobileNav();

    expect(primary.map((item) => item.key)).toEqual([
      "barberias",
      "auditoria",
    ]);
    expect(more).toEqual([]);
  });
});

describe("esRutaActiva", () => {
  it("marca la sección actual y sus subrutas", () => {
    expect(esRutaActiva("/panel/agenda", "/panel/agenda")).toBe(true);
    expect(esRutaActiva("/panel/agenda/123", "/panel/agenda")).toBe(true);
  });

  it("no mezcla secciones distintas", () => {
    expect(esRutaActiva("/panel/servicios", "/panel/agenda")).toBe(false);
  });

  it("trata las raíces como coincidencia exacta", () => {
    expect(esRutaActiva("/panel", "/panel")).toBe(true);
    expect(esRutaActiva("/panel/agenda", "/panel")).toBe(false);
    expect(esRutaActiva("/admin", "/admin")).toBe(true);
    expect(esRutaActiva("/admin/auditoria", "/admin")).toBe(false);
    expect(esRutaActiva("/admin/auditoria", "/admin/auditoria")).toBe(true);
  });
});

describe("hrefAgenda", () => {
  it("incluye fecha y vista", () => {
    expect(hrefAgenda("2026-12-08", "dia")).toBe(
      "/panel/agenda?fecha=2026-12-08&vista=dia"
    );
  });

  it("agrega el barbero cuando existe", () => {
    expect(hrefAgenda("2026-12-08", "semana", "b1")).toBe(
      "/panel/agenda?fecha=2026-12-08&vista=semana&barbero=b1"
    );
  });
});
