import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  isNull,
  lt,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";

import {
  auditoria,
  barberias,
  barberos,
  citas,
  horarios_trabajo,
  invitaciones,
  membresias,
  notasAdmin,
  servicios,
  suscripciones,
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

export type PlanSuscripcion = "prueba" | "basico" | "pro";
export type PagoEstado = "pendiente" | "pagado" | "exento";
export type EstadoInvitacionDueno =
  | "pendiente"
  | "usada"
  | "vencida"
  | "revocada"
  | "sin_invitacion";

export type FiltroEstadoBarberia = EstadoAdminBarberia;

export interface AdminPrimerosPasos {
  servicios: boolean;
  horarios: boolean;
  whatsapp: boolean;
}

export interface AdminBarberiaFila {
  id: string;
  nombre: string;
  slug: string;
  activa: boolean;
  estado: EstadoAdminBarberia;
  createdAt: string;
  cantidadBarberos: number;
  cantidadServicios: number;
  citasUltimoMes: number;
  ultimaActividad: string | null;
  primerosPasos: AdminPrimerosPasos;
  invitacionDueno: EstadoInvitacionDueno;
  plan: PlanSuscripcion;
  venceAt: string | null;
  pagoEstado: PagoEstado;
  montoCentavos: number | null;
}

export interface AdminBarberiaDetalle extends AdminBarberiaFila {
  direccion: string | null;
  telefonoWhatsapp: string | null;
  timezone: string;
}

export interface AdminBarberiaFiltros {
  texto?: string;
  estado?: FiltroEstadoBarberia;
  plan?: PlanSuscripcion;
  vencidas?: boolean;
  porVencer?: boolean;
  inactivas?: boolean;
  page?: number;
  pageSize?: number;
}

export interface AdminBarberiaPagina {
  items: AdminBarberiaFila[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminAlertas {
  porVencer: number;
  vencidas: number;
  inactivas: number;
}

export interface NotaAdminItem {
  id: string;
  barberiaId: string;
  texto: string;
  creadaPor: string;
  creadaPorEmail: string | null;
  createdAt: string;
  updatedAt: string;
}

const DIA_MS_ADMIN = 24 * 60 * 60 * 1000;
const DIAS_INACTIVIDAD = 14;
const DIAS_POR_VENCER = 7;

interface AgregadosAdmin {
  barberos: Map<string, number>;
  servicios: Map<string, number>;
  horarios: Map<string, number>;
  citasUltimoMes: Map<string, number>;
  ultimaCita: Map<string, string>;
  ultimaMembresia: Map<string, string>;
  duenos: Set<string>;
  invitacionDueno: Map<string, EstadoInvitacionDueno>;
}

function fechaMs(iso: string | null | undefined): number | null {
  if (!iso) {
    return null;
  }
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function mayorIso(a: string | null, b: string | null): string | null {
  const msA = fechaMs(a);
  const msB = fechaMs(b);

  if (msA === null && msB === null) {
    return null;
  }
  if (msA === null) {
    return b;
  }
  if (msB === null) {
    return a;
  }
  return msA >= msB ? a : b;
}

function estadoInvitacion(
  fila: {
    usadaAt: string | null;
    revocadaAt: string | null;
    expiraAt: string;
  },
  now: Date
): EstadoInvitacionDueno {
  if (fila.usadaAt) {
    return "usada";
  }
  if (fila.revocadaAt) {
    return "revocada";
  }
  const expira = fechaMs(fila.expiraAt);
  if (expira !== null && expira <= now.getTime()) {
    return "vencida";
  }
  return "pendiente";
}

function esInactiva(
  ultimaActividad: string | null,
  createdAt: string,
  now: Date
): boolean {
  const limite = now.getTime() - DIAS_INACTIVIDAD * DIA_MS_ADMIN;
  const actividad = fechaMs(ultimaActividad);
  if (actividad !== null) {
    return actividad < limite;
  }
  const creada = fechaMs(createdAt);
  return creada !== null && creada < limite;
}

async function cargarAgregados(
  database: Database,
  now: Date
): Promise<AgregadosAdmin> {
  const desde30 = new Date(now.getTime() - 30 * DIA_MS_ADMIN).toISOString();

  const [
    barberosFilas,
    serviciosFilas,
    horariosFilas,
    citasFilas,
    membresiaFilas,
    invitacionFilas,
  ] = await Promise.all([
    database
      .select({ barberiaId: barberos.barberiaId, total: count() })
      .from(barberos)
      .where(and(eq(barberos.activo, true), isNull(barberos.archivedAt)))
      .groupBy(barberos.barberiaId),
    database
      .select({ barberiaId: servicios.barberiaId, total: count() })
      .from(servicios)
      .where(and(eq(servicios.activo, true), isNull(servicios.archivedAt)))
      .groupBy(servicios.barberiaId),
    database
      .select({ barberiaId: horarios_trabajo.barberiaId, total: count() })
      .from(horarios_trabajo)
      .groupBy(horarios_trabajo.barberiaId),
    database
      .select({
        barberiaId: citas.barberiaId,
        totalMes: sql<number>`count(*) FILTER (WHERE ${citas.inicio} >= ${desde30}::timestamptz)`,
        ultima: sql<string | null>`max(${citas.inicio})`,
      })
      .from(citas)
      .groupBy(citas.barberiaId),
    database
      .select({
        barberiaId: membresias.barberiaId,
        rol: membresias.rol,
        ultima: sql<string | null>`max(${membresias.updatedAt})`,
      })
      .from(membresias)
      .groupBy(membresias.barberiaId, membresias.rol),
    database
      .select({
        barberiaId: invitaciones.barberiaId,
        usadaAt: invitaciones.usadaAt,
        revocadaAt: invitaciones.revocadaAt,
        expiraAt: invitaciones.expiraAt,
        createdAt: invitaciones.createdAt,
      })
      .from(invitaciones)
      .where(eq(invitaciones.rol, "dueno"))
      .orderBy(desc(invitaciones.createdAt)),
  ]);

  const barberosMap = new Map<string, number>();
  for (const fila of barberosFilas) {
    barberosMap.set(fila.barberiaId, Number(fila.total));
  }

  const serviciosMap = new Map<string, number>();
  for (const fila of serviciosFilas) {
    serviciosMap.set(fila.barberiaId, Number(fila.total));
  }

  const horariosMap = new Map<string, number>();
  for (const fila of horariosFilas) {
    horariosMap.set(fila.barberiaId, Number(fila.total));
  }

  const citasMesMap = new Map<string, number>();
  const ultimaCitaMap = new Map<string, string>();
  for (const fila of citasFilas) {
    citasMesMap.set(fila.barberiaId, Number(fila.totalMes));
    if (fila.ultima) {
      ultimaCitaMap.set(fila.barberiaId, fila.ultima);
    }
  }

  const ultimaMembresiaMap = new Map<string, string>();
  const duenos = new Set<string>();
  for (const fila of membresiaFilas) {
    if (fila.rol === 0) {
      duenos.add(fila.barberiaId);
    }
    if (fila.ultima) {
      const previa = ultimaMembresiaMap.get(fila.barberiaId) ?? null;
      const mayor = mayorIso(previa, fila.ultima);
      if (mayor) {
        ultimaMembresiaMap.set(fila.barberiaId, mayor);
      }
    }
  }

  const invitacionMap = new Map<string, EstadoInvitacionDueno>();
  for (const fila of invitacionFilas) {
    if (invitacionMap.has(fila.barberiaId)) {
      continue;
    }
    invitacionMap.set(fila.barberiaId, estadoInvitacion(fila, now));
  }

  return {
    barberos: barberosMap,
    servicios: serviciosMap,
    horarios: horariosMap,
    citasUltimoMes: citasMesMap,
    ultimaCita: ultimaCitaMap,
    ultimaMembresia: ultimaMembresiaMap,
    duenos,
    invitacionDueno: invitacionMap,
  };
}

interface FilaBarberiaBase {
  id: string;
  nombre: string;
  slug: string;
  activa: boolean;
  createdAt: string;
  direccion: string | null;
  telefonoWhatsapp: string | null;
  timezone: string;
  plan: PlanSuscripcion | null;
  venceAt: string | null;
  pagoEstado: PagoEstado | null;
  montoCentavos: number | null;
}

function mapearFila(
  fila: FilaBarberiaBase,
  agregados: AgregadosAdmin
): AdminBarberiaDetalle {
  const ultimaActividad = mayorIso(
    agregados.ultimaCita.get(fila.id) ?? null,
    agregados.ultimaMembresia.get(fila.id) ?? null
  );

  const tieneDueno = agregados.duenos.has(fila.id);
  const estado: EstadoAdminBarberia = !fila.activa
    ? "suspendida"
    : tieneDueno
      ? "activa"
      : "pendiente";

  return {
    id: fila.id,
    nombre: fila.nombre,
    slug: fila.slug,
    activa: fila.activa,
    estado,
    createdAt: fila.createdAt,
    cantidadBarberos: agregados.barberos.get(fila.id) ?? 0,
    cantidadServicios: agregados.servicios.get(fila.id) ?? 0,
    citasUltimoMes: agregados.citasUltimoMes.get(fila.id) ?? 0,
    ultimaActividad,
    primerosPasos: {
      servicios: (agregados.servicios.get(fila.id) ?? 0) > 0,
      horarios: (agregados.horarios.get(fila.id) ?? 0) > 0,
      whatsapp: Boolean(fila.telefonoWhatsapp),
    },
    invitacionDueno:
      agregados.invitacionDueno.get(fila.id) ?? "sin_invitacion",
    plan: fila.plan ?? "prueba",
    venceAt: fila.venceAt,
    pagoEstado: fila.pagoEstado ?? "pendiente",
    montoCentavos: fila.montoCentavos,
    direccion: fila.direccion,
    telefonoWhatsapp: fila.telefonoWhatsapp,
    timezone: fila.timezone,
  };
}

const CAMPOS_BASE_BARBERIA = {
  id: barberias.id,
  nombre: barberias.nombre,
  slug: barberias.slug,
  activa: barberias.activa,
  createdAt: barberias.createdAt,
  direccion: barberias.direccion,
  telefonoWhatsapp: barberias.telefonoWhatsapp,
  timezone: barberias.timezone,
  plan: suscripciones.plan,
  venceAt: suscripciones.venceAt,
  pagoEstado: suscripciones.pagoEstado,
  montoCentavos: suscripciones.montoCentavos,
};

async function seleccionarBarberiasConSuscripcion(
  database: Database,
  where: ReturnType<typeof and> | undefined,
  limite?: number
): Promise<FilaBarberiaBase[]> {
  const query = database
    .select(CAMPOS_BASE_BARBERIA)
    .from(barberias)
    .leftJoin(suscripciones, eq(suscripciones.barberiaId, barberias.id))
    .where(where)
    .orderBy(desc(barberias.createdAt));

  if (limite !== undefined) {
    return query.limit(limite);
  }

  return query;
}

export async function buscarBarberiasAdmin(
  adminUsuarioId: string,
  database: Database,
  filtros: AdminBarberiaFiltros = {},
  now: Date = new Date()
): Promise<AdminBarberiaPagina | null> {
  if (!(await esAdminPlataforma(adminUsuarioId, database))) {
    return null;
  }

  const condiciones = [];
  const texto = filtros.texto?.trim();
  if (texto) {
    const patron = `%${texto}%`;
    condiciones.push(
      or(ilike(barberias.nombre, patron), ilike(barberias.slug, patron))
    );
  }
  if (filtros.plan) {
    condiciones.push(eq(suscripciones.plan, filtros.plan));
  }

  const ahoraIso = now.toISOString();
  const enSieteDias = new Date(
    now.getTime() + DIAS_POR_VENCER * DIA_MS_ADMIN
  ).toISOString();

  if (filtros.vencidas) {
    condiciones.push(
      and(isNotNull(suscripciones.venceAt), lt(suscripciones.venceAt, ahoraIso))
    );
  }
  if (filtros.porVencer) {
    condiciones.push(
      and(
        isNotNull(suscripciones.venceAt),
        gte(suscripciones.venceAt, ahoraIso),
        lt(suscripciones.venceAt, enSieteDias)
      )
    );
  }

  const where = condiciones.length > 0 ? and(...condiciones) : undefined;

  const [filas, agregados] = await Promise.all([
    seleccionarBarberiasConSuscripcion(database, where),
    cargarAgregados(database, now),
  ]);

  let resultado = filas.map((fila) => mapearFila(fila, agregados));

  if (filtros.estado) {
    resultado = resultado.filter((fila) => fila.estado === filtros.estado);
  }
  if (filtros.inactivas) {
    resultado = resultado.filter((fila) =>
      esInactiva(fila.ultimaActividad, fila.createdAt, now)
    );
  }

  const total = resultado.length;
  const page = Math.max(1, Math.floor(filtros.page ?? 1));
  const pageSize = Math.max(1, Math.min(50, Math.floor(filtros.pageSize ?? 20)));
  const inicio = (page - 1) * pageSize;

  return {
    items: resultado.slice(inicio, inicio + pageSize),
    total,
    page,
    pageSize,
  };
}

export async function getAdminBarberiaDetalle(
  adminUsuarioId: string,
  barberiaId: string,
  database: Database,
  now: Date = new Date()
): Promise<AdminBarberiaDetalle | null> {
  if (!(await esAdminPlataforma(adminUsuarioId, database))) {
    return null;
  }

  const [filas, agregados] = await Promise.all([
    seleccionarBarberiasConSuscripcion(
      database,
      eq(barberias.id, barberiaId),
      1
    ),
    cargarAgregados(database, now),
  ]);

  const fila = filas[0];
  if (!fila) {
    return null;
  }

  return mapearFila(fila, agregados);
}

export async function getAdminAlertas(
  adminUsuarioId: string,
  database: Database,
  now: Date = new Date()
): Promise<AdminAlertas | null> {
  if (!(await esAdminPlataforma(adminUsuarioId, database))) {
    return null;
  }

  const [suscripcionesFilas, barberiasFilas, agregados] = await Promise.all([
    database
      .select({ venceAt: suscripciones.venceAt })
      .from(suscripciones),
    database
      .select({ id: barberias.id, createdAt: barberias.createdAt })
      .from(barberias),
    cargarAgregados(database, now),
  ]);

  const ahora = now.getTime();
  const enSieteDias = ahora + DIAS_POR_VENCER * DIA_MS_ADMIN;
  let vencidas = 0;
  let porVencer = 0;

  for (const fila of suscripcionesFilas) {
    const vence = fechaMs(fila.venceAt);
    if (vence === null) {
      continue;
    }
    if (vence < ahora) {
      vencidas += 1;
    } else if (vence < enSieteDias) {
      porVencer += 1;
    }
  }

  let inactivas = 0;
  for (const fila of barberiasFilas) {
    const ultima = mayorIso(
      agregados.ultimaCita.get(fila.id) ?? null,
      agregados.ultimaMembresia.get(fila.id) ?? null
    );
    if (esInactiva(ultima, fila.createdAt, now)) {
      inactivas += 1;
    }
  }

  return { porVencer, vencidas, inactivas };
}

export async function listNotasAdmin(
  adminUsuarioId: string,
  barberiaId: string,
  database: Database
): Promise<NotaAdminItem[] | null> {
  if (!(await esAdminPlataforma(adminUsuarioId, database))) {
    return null;
  }

  return database
    .select({
      id: notasAdmin.id,
      barberiaId: notasAdmin.barberiaId,
      texto: notasAdmin.texto,
      creadaPor: notasAdmin.creadaPor,
      creadaPorEmail: usuarios.email,
      createdAt: notasAdmin.createdAt,
      updatedAt: notasAdmin.updatedAt,
    })
    .from(notasAdmin)
    .leftJoin(usuarios, eq(usuarios.id, notasAdmin.creadaPor))
    .where(eq(notasAdmin.barberiaId, barberiaId))
    .orderBy(desc(notasAdmin.createdAt));
}

export async function listAuditoriaBarberia(
  adminUsuarioId: string,
  barberiaId: string,
  database: Database,
  limit: number = 50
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
    .where(eq(auditoria.barberiaId, barberiaId))
    .orderBy(desc(auditoria.createdAt))
    .limit(Math.max(1, Math.min(limit, 100)));
}
