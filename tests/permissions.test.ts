import { describe, expect, it } from "vitest";

import {
  codigoDenegado,
  esBarbero,
  esDueno,
  puede,
  type PermisoAccion,
} from "../src/server/permissions";
import { BARBERIA_A, BARBERIA_B, BARBERO_A2 } from "./helpers/server-fixtures";
import {
  CONTEXTO_A,
  CONTEXTO_B,
  CONTEXTO_BARBERO_A,
} from "./helpers/panel-context";

const ACCIONES_DUENO: PermisoAccion[] = [
  "agenda.ver",
  "agenda.gestionar",
  "agenda.crear_manual",
  "horarios.ver",
  "horarios.editar",
  "bloqueos.gestionar",
  "perfil.editar",
  "servicios.gestionar",
  "barberos.gestionar",
  "barberos.invitar",
  "barberos.desligar",
  "ajustes.editar",
  "marca.editar",
  "avisos.gestionar",
  "lealtad.configurar",
  "lealtad.sellar",
  "lealtad.canjear",
];

describe("permisos del panel", () => {
  it("identifica solo al dueño como dueño", () => {
    expect(esDueno(CONTEXTO_A)).toBe(true);
    expect(esDueno(CONTEXTO_BARBERO_A)).toBe(false);
    expect(esDueno(null)).toBe(false);
  });

  it("el dueño puede todo dentro de su barbería", () => {
    for (const accion of ACCIONES_DUENO) {
      expect(
        puede(CONTEXTO_A, accion, { barberiaId: BARBERIA_A })
      ).toBe(true);
    }
  });

  it("nadie puede operar sobre otra barbería", () => {
    for (const accion of ACCIONES_DUENO) {
      expect(
        puede(CONTEXTO_A, accion, { barberiaId: BARBERIA_B })
      ).toBe(false);
    }

    expect(
      puede(CONTEXTO_BARBERO_A, "agenda.ver", {
        barberiaId: BARBERIA_B,
        barberoId: CONTEXTO_BARBERO_A.barberoId,
      })
    ).toBe(false);
  });

  it("sin sesión no hay permisos", () => {
    for (const accion of ACCIONES_DUENO) {
      expect(puede(null, accion, { barberiaId: BARBERIA_A })).toBe(false);
    }
  });

  it("el barbero solo opera sobre su propio barbero", () => {
    const propio = CONTEXTO_BARBERO_A.barberoId;

    for (const accion of [
      "agenda.ver",
      "agenda.gestionar",
      "agenda.crear_manual",
      "horarios.ver",
      "horarios.editar",
      "perfil.editar",
      "lealtad.sellar",
      "lealtad.canjear",
    ] as const) {
      expect(
        puede(CONTEXTO_BARBERO_A, accion, {
          barberiaId: BARBERIA_A,
          barberoId: propio,
        })
      ).toBe(true);

      expect(
        puede(CONTEXTO_BARBERO_A, accion, {
          barberiaId: BARBERIA_A,
          barberoId: BARBERO_A2,
        })
      ).toBe(false);
    }
  });

  it("el barbero gestiona sus bloqueos pero no los globales", () => {
    expect(
      puede(CONTEXTO_BARBERO_A, "bloqueos.gestionar", {
        barberiaId: BARBERIA_A,
        barberoId: CONTEXTO_BARBERO_A.barberoId,
      })
    ).toBe(true);

    expect(
      puede(CONTEXTO_BARBERO_A, "bloqueos.gestionar", {
        barberiaId: BARBERIA_A,
        barberoId: null,
        bloqueoGlobal: true,
      })
    ).toBe(false);
  });

  it("el barbero no puede administrar el negocio", () => {
    for (const accion of [
      "servicios.gestionar",
      "barberos.gestionar",
      "barberos.invitar",
      "barberos.desligar",
      "ajustes.editar",
      "marca.editar",
      "avisos.gestionar",
      "lealtad.configurar",
    ] as const) {
      expect(
        puede(CONTEXTO_BARBERO_A, accion, { barberiaId: BARBERIA_A })
      ).toBe(false);
    }
  });

  it("un barbero sin barbero vinculado no puede operar", () => {
    const contextoSinBarbero = {
      ...CONTEXTO_BARBERO_A,
      barberoId: null,
    };

    expect(
      puede(contextoSinBarbero, "agenda.ver", {
        barberiaId: BARBERIA_A,
        barberoId: CONTEXTO_BARBERO_A.barberoId,
      })
    ).toBe(false);
  });

  it("identifica el rol y oculta recursos ajenos al barbero", () => {
    expect(esBarbero(CONTEXTO_BARBERO_A)).toBe(true);
    expect(esBarbero(CONTEXTO_A)).toBe(false);

    expect(codigoDenegado(CONTEXTO_BARBERO_A)).toBe("NO_ENCONTRADO");
    expect(codigoDenegado(CONTEXTO_A)).toBe("NO_AUTORIZADO");
    expect(codigoDenegado(null)).toBe("NO_AUTORIZADO");
    expect(codigoDenegado(CONTEXTO_A, false)).toBe("NO_AUTORIZADO");
    expect(codigoDenegado(CONTEXTO_B, false)).toBe("NO_AUTORIZADO");
  });
});
