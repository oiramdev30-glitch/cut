import { and, count, eq, inArray, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import * as schema from "../../db/schema";
import {
  barberiaModulos as barberia_modulos,
  barberias,
  clientes,
  lealtad_config,
  lealtad_servicios,
  lealtad_sellos,
  lealtad_tarjetas_acceso,
  servicios,
} from "../../db/schema";
import { moduloActivo as moduloActivoDe } from "../../lib/modulos";
import {
  MODULO_LEALTAD,
  progresoLealtad,
  textoPremioLealtad,
  type LealtadPremio,
  type ProgresoLealtad,
} from "../../lib/lealtad";
import { tenantFilter } from "../tenant";

/** Acepta la base de la app y una transacción abierta de la misma. */
export type LealtadDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

export type LealtadConfigRow = typeof lealtad_config.$inferSelect;

export interface LealtadProgresoCliente extends ProgresoLealtad {
  premio: LealtadPremio;
  premioTexto: string;
  colorTarjeta: string;
  iconoSello: string;
}

export interface LealtadProgresos {
  premio: LealtadPremio;
  premioTexto: string;
  porCliente: Record<string, ProgresoLealtad>;
}

export interface TarjetaLealtadPublica {
  barberiaId: string;
  barberiaNombre: string;
  logoPath: string | null;
  clienteNombre: string;
  metaCortes: number;
  colorTarjeta: string;
  iconoSello: string;
  sellosSinCanjear: number;
  listoParaCanje: boolean;
  premioTexto: string;
}

export async function getLealtadConfig(
  barberiaId: string,
  database: LealtadDatabase,
): Promise<LealtadConfigRow | null> {
  const [row] = await database
    .select()
    .from(lealtad_config)
    .where(eq(lealtad_config.barberiaId, barberiaId))
    .limit(1);
  return row ?? null;
}

export async function getModulosBarberia(
  barberiaId: string,
  database: LealtadDatabase,
): Promise<{ modulo: string; activo: boolean }[]> {
  return database
    .select({
      modulo: barberia_modulos.modulo,
      activo: barberia_modulos.activo,
    })
    .from(barberia_modulos)
    .where(eq(barberia_modulos.barberiaId, barberiaId));
}

/**
 * Puerta del módulo en servidor: exige la configuración activa y el registro
 * en `barberia_modulos`. Si falta cualquiera de los dos, el módulo está
 * apagado y ninguna acción de lealtad procede.
 */
export async function getLealtadConfigActiva(
  barberiaId: string,
  database: LealtadDatabase,
): Promise<LealtadConfigRow | null> {
  const [config, modulos] = await Promise.all([
    getLealtadConfig(barberiaId, database),
    getModulosBarberia(barberiaId, database),
  ]);

  if (!config?.activa || !moduloActivoDe(modulos, MODULO_LEALTAD)) {
    return null;
  }

  return config;
}

export async function listarServiciosLealtadIds(
  barberiaId: string,
  database: LealtadDatabase,
): Promise<string[]> {
  const filas = await database
    .select({ servicioId: lealtad_servicios.servicioId })
    .from(lealtad_servicios)
    .where(eq(lealtad_servicios.barberiaId, barberiaId));

  return filas.map((fila) => fila.servicioId);
}

async function premioDeConfig(
  barberiaId: string,
  config: LealtadConfigRow,
  database: LealtadDatabase,
): Promise<LealtadPremio> {
  let servicioNombre: string | null = null;

  if (config.premioTipo === "servicio_gratis" && config.premioServicioId) {
    const [servicio] = await database
      .select({ nombre: servicios.nombre })
      .from(servicios)
      .where(
        tenantFilter(
          barberiaId,
          servicios.barberiaId,
          eq(servicios.id, config.premioServicioId),
        ),
      )
      .limit(1);
    servicioNombre = servicio?.nombre ?? null;
  }

  return {
    tipo: config.premioTipo,
    porcentaje: config.premioPorcentaje,
    servicioId: config.premioServicioId,
    servicioNombre,
    texto: config.premioTexto,
  };
}

async function contarSellosSinCanjear(
  barberiaId: string,
  clienteId: string,
  database: LealtadDatabase,
): Promise<number> {
  const [resultado] = await database
    .select({ value: count() })
    .from(lealtad_sellos)
    .where(
      and(
        eq(lealtad_sellos.barberiaId, barberiaId),
        eq(lealtad_sellos.clienteId, clienteId),
        isNull(lealtad_sellos.canjeId),
      ),
    );
  return resultado?.value ?? 0;
}

export async function getProgresoLealtad(
  barberiaId: string,
  clienteId: string,
  database: LealtadDatabase,
): Promise<LealtadProgresoCliente | null> {
  const config = await getLealtadConfigActiva(barberiaId, database);
  if (!config) {
    return null;
  }

  const [premio, sellos] = await Promise.all([
    premioDeConfig(barberiaId, config, database),
    contarSellosSinCanjear(barberiaId, clienteId, database),
  ]);

  return {
    ...progresoLealtad(sellos, config.metaCortes),
    premio,
    premioTexto: textoPremioLealtad(premio),
    colorTarjeta: config.colorTarjeta,
    iconoSello: config.iconoSello,
  };
}

/** Progresos de varios clientes en lote (agenda), o null si el módulo está apagado. */
export async function getProgresosLealtad(
  barberiaId: string,
  clienteIds: readonly string[],
  database: LealtadDatabase,
): Promise<LealtadProgresos | null> {
  const config = await getLealtadConfigActiva(barberiaId, database);
  if (!config) {
    return null;
  }

  const premio = await premioDeConfig(barberiaId, config, database);
  const porCliente: Record<string, ProgresoLealtad> = {};

  const ids = [...new Set(clienteIds)];
  if (ids.length === 0) {
    return { premio, premioTexto: textoPremioLealtad(premio), porCliente };
  }

  const filas = await database
    .select({ clienteId: lealtad_sellos.clienteId, value: count() })
    .from(lealtad_sellos)
    .where(
      and(
        eq(lealtad_sellos.barberiaId, barberiaId),
        inArray(lealtad_sellos.clienteId, ids),
        isNull(lealtad_sellos.canjeId),
      ),
    )
    .groupBy(lealtad_sellos.clienteId);

  const conteos = new Map(filas.map((fila) => [fila.clienteId, fila.value]));
  for (const clienteId of ids) {
    porCliente[clienteId] = progresoLealtad(
      conteos.get(clienteId) ?? 0,
      config.metaCortes,
    );
  }

  return { premio, premioTexto: textoPremioLealtad(premio), porCliente };
}

/**
 * Tarjeta pública por hash del token privado. Nunca busca por teléfono ni
 * nombre: sin hash coincidente (o con el módulo apagado) devuelve null.
 */
export async function getTarjetaPorTokenHash(
  tokenHash: string,
  database: LealtadDatabase,
): Promise<TarjetaLealtadPublica | null> {
  const [row] = await database
    .select({
      barberiaId: lealtad_tarjetas_acceso.barberiaId,
      clienteId: lealtad_tarjetas_acceso.clienteId,
      barberiaNombre: barberias.nombre,
      logoPath: barberias.logoPath,
      clienteNombre: clientes.nombre,
    })
    .from(lealtad_tarjetas_acceso)
    .innerJoin(
      barberias,
      eq(barberias.id, lealtad_tarjetas_acceso.barberiaId),
    )
    .innerJoin(
      clientes,
      and(
        eq(clientes.id, lealtad_tarjetas_acceso.clienteId),
        eq(clientes.barberiaId, lealtad_tarjetas_acceso.barberiaId),
      ),
    )
    .where(eq(lealtad_tarjetas_acceso.tokenHash, tokenHash))
    .limit(1);

  if (!row) {
    return null;
  }

  const config = await getLealtadConfigActiva(row.barberiaId, database);
  if (!config) {
    return null;
  }

  const [premio, sellos] = await Promise.all([
    premioDeConfig(row.barberiaId, config, database),
    contarSellosSinCanjear(row.barberiaId, row.clienteId, database),
  ]);
  const progreso = progresoLealtad(sellos, config.metaCortes);

  return {
    barberiaId: row.barberiaId,
    barberiaNombre: row.barberiaNombre,
    logoPath: row.logoPath,
    clienteNombre: row.clienteNombre,
    metaCortes: config.metaCortes,
    colorTarjeta: config.colorTarjeta,
    iconoSello: config.iconoSello,
    sellosSinCanjear: progreso.sellosSinCanjear,
    listoParaCanje: progreso.listoParaCanje,
    premioTexto: textoPremioLealtad(premio),
  };
}

/** ¿El hash corresponde al acceso privado de este cliente en esta barbería? */
export async function tarjetaAccesoCoincide(
  barberiaId: string,
  clienteId: string,
  tokenHash: string,
  database: LealtadDatabase,
): Promise<boolean> {
  const [row] = await database
    .select({ tokenHash: lealtad_tarjetas_acceso.tokenHash })
    .from(lealtad_tarjetas_acceso)
    .where(
      and(
        eq(lealtad_tarjetas_acceso.barberiaId, barberiaId),
        eq(lealtad_tarjetas_acceso.clienteId, clienteId),
        eq(lealtad_tarjetas_acceso.tokenHash, tokenHash),
      ),
    )
    .limit(1);

  return Boolean(row);
}
