import { and, count, desc, eq, gt, gte, isNull } from "drizzle-orm";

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
