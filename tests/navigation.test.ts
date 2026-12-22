import { describe, expect, it } from "vitest";

import {
  adminMobileNav,
  adminNavItems,
  esRutaActiva,
  hrefAgenda,
  panelInicioItem,
  panelMobileNav,
  panelNavGroups,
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
      "promociones",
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
      "promociones",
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

describe("grupos del menú lateral", () => {
  it("muestra los tres grupos completos al dueño", () => {
    const groups = panelNavGroups(true);

    expect(
      groups.map((group) => ({
        key: group.key,
        label: group.label,
        items: group.items.map((item) => item.key),
      }))
    ).toEqual([
      {
        key: "operacion",
        label: "Operación",
        items: ["agenda", "servicios", "barberos", "horarios"],
      },
      {
        key: "tu_negocio",
        label: "Tu negocio",
        items: ["marca", "avisos", "promociones", "ajustes"],
      },
      {
        key: "cuenta",
        label: "Cuenta",
        items: ["perfil"],
      },
    ]);
  });

  it("deja al barbero solo sus secciones y omite grupos vacíos", () => {
    const groups = panelNavGroups(false);

    expect(
      groups.map((group) => ({
        key: group.key,
        label: group.label,
        items: group.items.map((item) => item.key),
      }))
    ).toEqual([
      {
        key: "operacion",
        label: "Operación",
        items: ["agenda", "horarios"],
      },
      {
        key: "cuenta",
        label: "Cuenta",
        items: ["perfil"],
      },
    ]);
  });

  it("expone Inicio para ambos roles", () => {
    expect(panelInicioItem(true)?.href).toBe("/panel");
    expect(panelInicioItem(false)?.href).toBe("/panel");
  });

  it("no duplica ítems entre Inicio y los grupos", () => {
    for (const esDueno of [true, false]) {
      const inicio = panelInicioItem(esDueno);
      const items = [
        ...(inicio ? [inicio] : []),
        ...panelNavGroups(esDueno).flatMap((group) => group.items),
      ];
      const keys = items.map((item) => item.key);
      const hrefs = items.map((item) => item.href);

      expect(new Set(keys).size).toBe(keys.length);
      expect(new Set(hrefs).size).toBe(hrefs.length);
      expect(keys.sort()).toEqual(
        panelNavItems(esDueno)
          .map((item) => item.key)
          .sort()
      );
    }
  });

  it("no duplica ítems en la navegación ni en la barra móvil", () => {
    for (const esDueno of [true, false]) {
      const navKeys = panelNavItems(esDueno).map((item) => item.key);
      const navHrefs = panelNavItems(esDueno).map((item) => item.href);
      const { primary, more } = panelMobileNav(esDueno);
      const mobileKeys = [...primary, ...more].map((item) => item.key);

      expect(new Set(navKeys).size).toBe(navKeys.length);
      expect(new Set(navHrefs).size).toBe(navHrefs.length);
      expect(new Set(mobileKeys).size).toBe(mobileKeys.length);
    }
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
