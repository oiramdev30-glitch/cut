import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";

import {
  barberiaModulos as barberia_modulos,
  citas,
  clientes,
  lealtad_canjes,
  lealtad_config,
  lealtad_servicios,
  lealtad_sellos,
  servicios,
} from "../../db/schema";
import {
  MODULO_LEALTAD,
  calcularTotalConPremio,
  validarConfigLealtad,
  type LealtadPremio,
} from "../../lib/lealtad";
import type { Database } from "../db";
import { codigoDenegado, puede } from "../permissions";
import {
  getLealtadConfig,
  getLealtadConfigActiva,
  listarServiciosLealtadIds,
  type LealtadDatabase,
} from "../queries/lealtad";
import type { SessionContext } from "../session";
import { tenantFilter } from "../tenant";
import { uuidSchema } from "../validation";
import type {
  CanjearLealtadResult,
  GuardarLealtadResult,
} from "./types";

const guardarConfigSchema = z.object({
  activa: z.boolean(),
  metaCortes: z.number().int(),
  premioTipo: z.enum(["servicio_gratis", "descuento_porcentaje"]),
  premioServicioId: uuidSchema.nullable(),
  premioPorcentaje: z.number().int().nullable(),
  premioTexto: z.string().trim().max(80).nullable(),
  serviciosCuentan: z.enum(["todos", "seleccionados"]),
  serviciosIds: z.array(uuidSchema),
  colorTarjeta: z.string(),
  iconoSello: z.string(),
});

export interface GuardarLealtadConfigInput {
  context: SessionContext | null;
  activa: boolean;
  metaCortes: number;
  premioTipo: "servicio_gratis" | "descuento_porcentaje";
  premioServicioId: string | null;
  premioPorcentaje: number | null;
  premioTexto: string | null;
  serviciosCuentan: "todos" | "seleccionados";
  serviciosIds: string[];
  colorTarjeta: string;
  iconoSello: string;
}

export interface ActivarLealtadInput {
  context: SessionContext | null;
}

export interface CanjearPremioInput {
  context: SessionContext | null;
  citaId: string;
}

const CONFIG_POR_DEFECTO = {
  metaCortes: 10,
  premioTipo: "descuento_porcentaje" as const,
  premioServicioId: null,
  premioPorcentaje: 10,
  premioTexto: null,
  serviciosCuentan: "todos" as const,
  colorTarjeta: "#2563eb",
  iconoSello: "tijeras",
};

/** Solo el dueño configura la lealtad; el barbero no puede. */
function denegadoConfiguracion(
  context: SessionContext | null,
  barberiaId: string,
): boolean {
  return !puede(context, "lealtad.configurar", { barberiaId });
}

export async function guardarLealtadConfig(
  input: GuardarLealtadConfigInput,
  database: Database,
): Promise<GuardarLealtadResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;
  if (denegadoConfiguracion(context, barberiaId)) {
    return { ok: false, code: codigoDenegado(context) };
  }

  const parsed = guardarConfigSchema.safeParse({
    activa: input.activa,
    metaCortes: input.metaCortes,
    premioTipo: input.premioTipo,
    premioServicioId: input.premioServicioId,
    premioPorcentaje: input.premioPorcentaje,
    premioTexto: input.premioTexto,
    serviciosCuentan: input.serviciosCuentan,
    serviciosIds: input.serviciosIds,
    colorTarjeta: input.colorTarjeta,
    iconoSello: input.iconoSello,
  });
  if (!parsed.success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const serviciosIds = [...new Set(parsed.data.serviciosIds)];
  const validacion = validarConfigLealtad({
    ...parsed.data,
    premioTexto: parsed.data.premioTexto || null,
    serviciosIds,
  });
  if (!validacion.ok) {
    return { ok: false, code: validacion.code };
  }

  const premioTexto = parsed.data.premioTexto?.trim() || null;

  try {
    return await database.transaction(async (tx) => {
      if (parsed.data.premioTipo === "servicio_gratis") {
        const [servicioPremio] = await tx
          .select({ id: servicios.id })
          .from(servicios)
          .where(
            tenantFilter(
              barberiaId,
              servicios.barberiaId,
              eq(servicios.id, parsed.data.premioServicioId ?? ""),
            ),
          )
          .limit(1);
        if (!servicioPremio) {
          return { ok: false, code: "DATOS_INVALIDOS" as const };
        }
      }

      if (parsed.data.serviciosCuentan === "seleccionados") {
        const encontrados = await tx
          .select({ id: servicios.id })
          .from(servicios)
          .where(
            and(
              eq(servicios.barberiaId, barberiaId),
              inArray(servicios.id, serviciosIds),
            ),
          );
        if (encontrados.length !== serviciosIds.length) {
          return { ok: false, code: "DATOS_INVALIDOS" as const };
        }
      }

      const valoresConfig = {
        barberiaId,
        activa: parsed.data.activa,
        metaCortes: parsed.data.metaCortes,
        premioTipo: parsed.data.premioTipo,
        premioServicioId: parsed.data.premioServicioId,
        premioPorcentaje: parsed.data.premioPorcentaje,
        premioTexto,
        serviciosCuentan: parsed.data.serviciosCuentan,
        colorTarjeta: parsed.data.colorTarjeta,
        iconoSello: parsed.data.iconoSello,
      };

      await tx
        .insert(lealtad_config)
        .values(valoresConfig)
        .onConflictDoUpdate({
          target: lealtad_config.barberiaId,
          set: {
            activa: valoresConfig.activa,
            metaCortes: valoresConfig.metaCortes,
            premioTipo: valoresConfig.premioTipo,
            premioServicioId: valoresConfig.premioServicioId,
            premioPorcentaje: valoresConfig.premioPorcentaje,
            premioTexto: valoresConfig.premioTexto,
            serviciosCuentan: valoresConfig.serviciosCuentan,
            colorTarjeta: valoresConfig.colorTarjeta,
            iconoSello: valoresConfig.iconoSello,
            updatedAt: new Date().toISOString(),
          },
        });

      await tx
        .delete(lealtad_servicios)
        .where(eq(lealtad_servicios.barberiaId, barberiaId));

      if (parsed.data.serviciosCuentan === "seleccionados") {
        await tx.insert(lealtad_servicios).values(
          serviciosIds.map((servicioId) => ({ barberiaId, servicioId })),
        );
      }

      await tx
        .insert(barberia_modulos)
        .values({
          barberiaId,
          modulo: MODULO_LEALTAD,
          activo: parsed.data.activa,
        })
        .onConflictDoUpdate({
          target: [barberia_modulos.barberiaId, barberia_modulos.modulo],
          set: { activo: parsed.data.activa },
        });

      return { ok: true as const, activa: parsed.data.activa };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

/**
 * Enciende el módulo creando la configuración por defecto (o reactivando la
 * existente sin tocar sus valores). Apagar conserva todos los datos.
 */
export async function activarLealtadConfig(
  input: ActivarLealtadInput,
  database: Database,
): Promise<GuardarLealtadResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;
  if (denegadoConfiguracion(context, barberiaId)) {
    return { ok: false, code: codigoDenegado(context) };
  }

  try {
    return await database.transaction(async (tx) => {
      const existente = await getLealtadConfig(barberiaId, tx);

      if (existente) {
        await tx
          .update(lealtad_config)
          .set({
            activa: true,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(lealtad_config.barberiaId, barberiaId));
      } else {
        await tx.insert(lealtad_config).values({
          barberiaId,
          activa: true,
          ...CONFIG_POR_DEFECTO,
        });
      }

      await tx
        .insert(barberia_modulos)
        .values({ barberiaId, modulo: MODULO_LEALTAD, activo: true })
        .onConflictDoUpdate({
          target: [barberia_modulos.barberiaId, barberia_modulos.modulo],
          set: { activo: true },
        });

      return { ok: true as const, activa: true };
    });
  } catch {
    return { ok: false, code: "ERROR_INTERNO" };
  }
}

function esViolacionUnica(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const record = error as Record<string, unknown>;
  const cause =
    typeof record.cause === "object" && record.cause !== null
      ? (record.cause as Record<string, unknown>)
      : null;

  return record.code === "23505" || cause?.code === "23505";
}

/**
 * Inserta el sello de una cita completada cuando el módulo está activo y el
 * servicio cuenta. Idempotente por `cita_id` UNIQUE: repetir no duplica.
 * Pensado para correr dentro de la transacción que marca la cita.
 */
export async function sellarCitaSiAplica(
  executor: LealtadDatabase,
  datos: {
    barberiaId: string;
    clienteId: string;
    citaId: string;
    servicioIds: readonly string[];
  },
): Promise<"insertado" | "no_aplica" | "ya_existe"> {
  const config = await getLealtadConfigActiva(datos.barberiaId, executor);
  if (!config) {
    return "no_aplica";
  }

  if (config.serviciosCuentan === "seleccionados") {
    const queCuentan = await listarServiciosLealtadIds(
      datos.barberiaId,
      executor,
    );
    const conjunto = new Set(queCuentan);
    if (!datos.servicioIds.some((servicioId) => conjunto.has(servicioId))) {
      return "no_aplica";
    }
  }

  const [insertado] = await executor
    .insert(lealtad_sellos)
    .values({
      barberiaId: datos.barberiaId,
      clienteId: datos.clienteId,
      citaId: datos.citaId,
    })
    .onConflictDoNothing({ target: lealtad_sellos.citaId })
    .returning({ id: lealtad_sellos.id });

  return insertado ? "insertado" : "ya_existe";
}

/**
 * Al revertir una cita completada: borra su sello si no fue canjeado; si ya
 * se canjeó, el cambio debe rechazarse (nada se borra).
 */
export async function eliminarSelloSiNoCanjeado(
  executor: LealtadDatabase,
  datos: { barberiaId: string; citaId: string },
): Promise<"eliminado" | "sin_sello" | "canjeado"> {
  const [sello] = await executor
    .select({ canjeId: lealtad_sellos.canjeId })
    .from(lealtad_sellos)
    .where(
      and(
        eq(lealtad_sellos.barberiaId, datos.barberiaId),
        eq(lealtad_sellos.citaId, datos.citaId),
      ),
    )
    .limit(1);

  if (!sello) {
    return "sin_sello";
  }

  if (sello.canjeId !== null) {
    return "canjeado";
  }

  await executor
    .delete(lealtad_sellos)
    .where(
      and(
        eq(lealtad_sellos.barberiaId, datos.barberiaId),
        eq(lealtad_sellos.citaId, datos.citaId),
        isNull(lealtad_sellos.canjeId),
      ),
    );

  return "eliminado";
}

/**
 * Canje del premio sobre una cita confirmada del cliente, en una sola
 * transacción con la fila del cliente bloqueada: consume exactamente
 * `metaCortes` sellos sin canjear (los más antiguos), registra el canje con
 * snapshot y deja la cita con el total premiado. Dos canjes concurrentes
 * sobre los mismos sellos dejan exactamente un ganador.
 */
export async function canjearPremioLealtad(
  input: CanjearPremioInput,
  database: Database,
): Promise<CanjearLealtadResult> {
  const context = input.context;
  if (!context) {
    return { ok: false, code: "NO_AUTORIZADO" };
  }

  const barberiaId = context.membresia.barberiaId;

  if (!uuidSchema.safeParse(input.citaId).success) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }

  const configInicial = await getLealtadConfigActiva(
    barberiaId,
    database,
  ).catch(() => null);
  if (!configInicial) {
    return { ok: false, code: "LEALTAD_APAGADA" };
  }

  const [citaPrevia] = await database
    .select({
      id: citas.id,
      clienteId: citas.clienteId,
      barberoId: citas.barberoId,
    })
    .from(citas)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        eq(citas.id, input.citaId),
      ),
    )
    .limit(1);

  if (!citaPrevia) {
    return { ok: false, code: "NO_ENCONTRADO" };
  }

  if (
    !puede(context, "lealtad.canjear", {
      barberiaId,
      barberoId: citaPrevia.barberoId,
    })
  ) {
    return { ok: false, code: codigoDenegado(context) };
  }

  if (!citaPrevia.clienteId) {
    return { ok: false, code: "DATOS_INVALIDOS" };
  }
  const clienteId = citaPrevia.clienteId;

  try {
    return await database.transaction(async (tx) => {
      const [cliente] = await tx
        .select({ id: clientes.id })
        .from(clientes)
        .where(
          and(
            eq(clientes.id, clienteId),
            eq(clientes.barberiaId, barberiaId),
          ),
        )
        .for("update")
        .limit(1);

      if (!cliente) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      const config = await getLealtadConfigActiva(barberiaId, tx);
      if (!config) {
        return { ok: false, code: "LEALTAD_APAGADA" as const };
      }

      const [cita] = await tx
        .select({
          id: citas.id,
          estado: citas.estado,
          totalCentavos: citas.totalCentavos,
        })
        .from(citas)
        .where(
          and(
            eq(citas.id, input.citaId),
            eq(citas.barberiaId, barberiaId),
          ),
        )
        .for("update")
        .limit(1);

      if (!cita) {
        return { ok: false, code: "NO_ENCONTRADO" as const };
      }

      if (cita.estado !== "confirmada") {
        return { ok: false, code: "TRANSICION_INVALIDA" as const };
      }

      const [canjePrevio] = await tx
        .select({ id: lealtad_canjes.id })
        .from(lealtad_canjes)
        .where(
          and(
            eq(lealtad_canjes.barberiaId, barberiaId),
            eq(lealtad_canjes.citaId, input.citaId),
          ),
        )
        .limit(1);

      if (canjePrevio) {
        return { ok: false, code: "LEALTAD_YA_CANJEADO" as const };
      }

      const sellos = await tx
        .select({ id: lealtad_sellos.id })
        .from(lealtad_sellos)
        .where(
          and(
            eq(lealtad_sellos.barberiaId, barberiaId),
            eq(lealtad_sellos.clienteId, clienteId),
            isNull(lealtad_sellos.canjeId),
          ),
        )
        .orderBy(asc(lealtad_sellos.createdAt), asc(lealtad_sellos.id))
        .limit(config.metaCortes)
        .for("update");

      if (sellos.length < config.metaCortes) {
        return { ok: false, code: "LEALTAD_SIN_SELLOS" as const };
      }

      const premio: LealtadPremio = {
        tipo: config.premioTipo,
        porcentaje: config.premioPorcentaje,
        servicioId: config.premioServicioId,
        servicioNombre: null,
        texto: config.premioTexto,
      };

      if (config.premioTipo === "servicio_gratis" && config.premioServicioId) {
        const [servicioPremio] = await tx
          .select({ nombre: servicios.nombre })
          .from(servicios)
          .where(
            and(
              eq(servicios.id, config.premioServicioId),
              eq(servicios.barberiaId, barberiaId),
            ),
          )
          .limit(1);
        premio.servicioNombre = servicioPremio?.nombre ?? null;
      }

      const totalAntes = Math.max(0, cita.totalCentavos ?? 0);
      const totalDespues = calcularTotalConPremio(totalAntes, premio);

      const [canje] = await tx
        .insert(lealtad_canjes)
        .values({
          barberiaId,
          clienteId,
          citaId: input.citaId,
          canjeadoPor: context.usuario.id,
          sellosUsados: config.metaCortes,
          premioTipo: premio.tipo,
          premioPorcentaje: premio.porcentaje,
          premioServicioId: premio.servicioId,
          premioServicioNombre: premio.servicioNombre,
          premioTexto: premio.texto,
          totalAntesCentavos: totalAntes,
          totalDespuesCentavos: totalDespues,
        })
        .returning({ id: lealtad_canjes.id });

      await tx
        .update(lealtad_sellos)
        .set({ canjeId: canje.id })
        .where(
          and(
            eq(lealtad_sellos.barberiaId, barberiaId),
            inArray(
              lealtad_sellos.id,
              sellos.map((sello) => sello.id),
            ),
          ),
        );

      await tx
        .update(citas)
        .set({ totalCentavos: totalDespues })
        .where(
          and(
            eq(citas.id, input.citaId),
            eq(citas.barberiaId, barberiaId),
          ),
        );

      return {
        ok: true as const,
        canjeId: canje.id,
        totalCentavos: totalDespues,
        totalAntesCentavos: totalAntes,
      };
    });
  } catch (error) {
    if (esViolacionUnica(error)) {
      return { ok: false, code: "LEALTAD_YA_CANJEADO" };
    }
    return { ok: false, code: "ERROR_INTERNO" };
  }
}
