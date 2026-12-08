import { and, count, desc, eq, gt, gte, isNull, lt } from "drizzle-orm";

import {
  auditoria,
  barberias,
  barberos,
  citas,
  invitaciones,
  membresias,
  usuarios,
} from "../../db/schema";
import type { Database } from "../db";
import { esAdminPlataforma } from "../admin";

export type EstadoAdminBarberia = "pendiente" | "activa" | "suspendida";

export interface AdminBarberiaResumen {
  id: string;
  nombre: string;
  slug: string;
  activa: boolean;
  estado: EstadoAdminBarberia;
  createdAt: string;
  cantidadBarberos: number;
  citasUltimoMes: number;
  invitacionPendiente: boolean;
}

function haceTreintaDias(now: Date): Date {
  return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
}

export async function listBarberiasAdmin(
  adminUsuarioId: string,
  database: Database,
  now: Date = new Date()
): Promise<AdminBarberiaResumen[] | null> {
  if (!(await esAdminPlataforma(adminUsuarioId, database))) {
    return null;
  }

  const [filas, conteoBarberos, conteoCitas, duenos, pendientes] =
    await Promise.all([
      database
        .select({
          id: barberias.id,
          nombre: barberias.nombre,
          slug: barberias.slug,
          activa: barberias.activa,
          createdAt: barberias.createdAt,
        })
        .from(barberias)
        .orderBy(desc(barberias.createdAt)),
      database
        .select({
          barberiaId: barberos.barberiaId,
          total: count(),
        })
        .from(barberos)
        .where(and(eq(barberos.activo, true), isNull(barberos.archivedAt)))
        .groupBy(barberos.barberiaId),
      database
        .select({
          barberiaId: citas.barberiaId,
          total: count(),
        })
        .from(citas)
        .where(gte(citas.inicio, haceTreintaDias(now).toISOString()))
        .groupBy(citas.barberiaId),
      database
        .select({ barberiaId: membresias.barberiaId })
        .from(membresias)
        .where(eq(membresias.rol, 0)),
      database
        .select({ barberiaId: invitaciones.barberiaId })
        .from(invitaciones)
        .where(
          and(
            eq(invitaciones.rol, "dueno"),
            isNull(invitaciones.usadaAt),
            isNull(invitaciones.revocadaAt),
            gt(invitaciones.expiraAt, now.toISOString())
          )
        ),
    ]);

  const barberosPorBarberia = new Map(
    conteoBarberos.map((fila) => [fila.barberiaId, Number(fila.total)])
  );
  const citasPorBarberia = new Map(
    conteoCitas.map((fila) => [fila.barberiaId, Number(fila.total)])
  );
  const duenosPorBarberia = new Set(duenos.map((fila) => fila.barberiaId));
  const pendientesPorBarberia = new Set(
    pendientes.map((fila) => fila.barberiaId)
  );

  return filas.map((fila) => {
    const tieneDueno = duenosPorBarberia.has(fila.id);

    return {
      id: fila.id,
      nombre: fila.nombre,
      slug: fila.slug,
      activa: fila.activa,
      estado: !fila.activa
        ? "suspendida"
        : tieneDueno
          ? "activa"
          : "pendiente",
      createdAt: fila.createdAt,
      cantidadBarberos: barberosPorBarberia.get(fila.id) ?? 0,
      citasUltimoMes: citasPorBarberia.get(fila.id) ?? 0,
      invitacionPendiente: pendientesPorBarberia.has(fila.id),
    };
  });
}

export interface AdminResumenSemana {
  inicio: string;
  fin: string;
  total: number;
}

/**
 * Cifras agregadas de la plataforma para el panel de administración. Solo
 * devuelve conteos: nunca nombres, teléfonos ni citas individuales de clientes.
 */
export interface AdminResumen {
  totalBarberias: number;
  activas: number;
  pendientes: number;
  suspendidas: number;
  citasUltimoMes: number;
  citasPorSemana: AdminResumenSemana[];
}

const DIA_MS = 24 * 60 * 60 * 1000;
const SEMANA_MS = 7 * DIA_MS;

export async function getAdminResumen(
  adminUsuarioId: string,
  database: Database,
  now: Date = new Date()
): Promise<AdminResumen | null> {
  if (!(await esAdminPlataforma(adminUsuarioId, database))) {
    return null;
  }

  const haceTreinta = new Date(now.getTime() - 30 * DIA_MS);
  const semanas = [3, 2, 1, 0].map((indice) => ({
    inicio: new Date(now.getTime() - (indice + 1) * SEMANA_MS),
    fin: new Date(now.getTime() - indice * SEMANA_MS),
  }));

  const [filas, duenos, citasMes] = await Promise.all([
    database
      .select({ id: barberias.id, activa: barberias.activa })
      .from(barberias),
    database
      .select({ barberiaId: membresias.barberiaId })
      .from(membresias)
      .where(eq(membresias.rol, 0)),
    database
      .select({ total: count() })
      .from(citas)
      .where(gte(citas.inicio, haceTreinta.toISOString())),
  ]);

  const conteosSemanas = await Promise.all(
    semanas.map((semana) =>
      database
        .select({ total: count() })
        .from(citas)
        .where(
          and(
            gte(citas.inicio, semana.inicio.toISOString()),
            lt(citas.inicio, semana.fin.toISOString())
          )
        )
    )
  );

  const duenosPorBarberia = new Set(duenos.map((fila) => fila.barberiaId));
  let activas = 0;
  let pendientes = 0;
  let suspendidas = 0;

  for (const fila of filas) {
    if (!fila.activa) {
      suspendidas += 1;
    } else if (duenosPorBarberia.has(fila.id)) {
      activas += 1;
    } else {
      pendientes += 1;
    }
  }

  return {
    totalBarberias: filas.length,
    activas,
    pendientes,
    suspendidas,
    citasUltimoMes: Number(citasMes[0]?.total ?? 0),
    citasPorSemana: semanas.map((semana, indice) => ({
      inicio: semana.inicio.toISOString(),
      fin: semana.fin.toISOString(),
      total: Number(conteosSemanas[indice]?.[0]?.total ?? 0),
    })),
  };
}

export interface AuditoriaAdminItem {
  id: string;
  accion: string;
  barberiaId: string | null;
  barberiaNombre: string | null;
  adminEmail: string | null;
  detalle: Record<string, unknown>;
  createdAt: string;
}

export async function listAuditoriaAdmin(
  adminUsuarioId: string,
  database: Database,
  limit: number = 30
): Promise<AuditoriaAdminItem[] | null> {
  if (!(await esAdminPlataforma(adminUsuarioId, database))) {
    return null;
  }

  return database
    .select({
      id: auditoria.id,
      accion: auditoria.accion,
      barberiaId: auditoria.barberiaId,
      barberiaNombre: barberias.nombre,
      adminEmail: usuarios.email,
      detalle: auditoria.detalle,
      createdAt: auditoria.createdAt,
    })
    .from(auditoria)
    .leftJoin(barberias, eq(barberias.id, auditoria.barberiaId))
    .leftJoin(usuarios, eq(usuarios.id, auditoria.adminId))
    .orderBy(desc(auditoria.createdAt))
    .limit(Math.max(1, Math.min(limit, 100)));
}
