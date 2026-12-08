import { and, asc, count, eq, gte, inArray, lt } from "drizzle-orm";

import { barberos, cita_servicios, citas, clientes } from "../../db/schema";
import { mondayOfWeek } from "../../lib/agenda";
import { addDaysToDateString, localToUtc, utcToLocal } from "../../lib/time";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";

export interface InicioProximaCita {
  id: string;
  inicio: string;
  estado: string | null;
  clienteNombre: string | null;
  barberoNombre: string | null;
  servicios: string[];
}

export interface InicioProximaCitaResumen {
  inicio: string;
  clienteNombre: string | null;
  barberoNombre: string | null;
}

export interface InicioResumen {
  fechaHoy: string;
  citasHoy: number;
  completadasHoy: number;
  ingresosHoyCentavos: number;
  citasSemana: number;
  proximaCita: InicioProximaCitaResumen | null;
  proximas: InicioProximaCita[];
}

export interface GetInicioResumenInput {
  barberiaId: string;
  timezone: string;
  barberoId?: string;
  ahora?: Date;
}

const ESTADOS_CANCELADOS = new Set([
  "cancelada_cliente",
  "cancelada_negocio",
]);

/**
 * Resumen de solo lectura para la pantalla de Inicio. Cuando se pasa
 * `barberoId` (rol barbero) las cifras se limitan a sus propias citas.
 */
export async function getInicioResumen(
  input: GetInicioResumenInput,
  database: Database
): Promise<InicioResumen> {
  const ahora = input.ahora ?? new Date();
  const fechaHoy = utcToLocal(ahora, input.timezone).fecha;

  const inicioDia = localToUtc(fechaHoy, "00:00", input.timezone);
  const finDia = localToUtc(
    addDaysToDateString(fechaHoy, 1),
    "00:00",
    input.timezone
  );
  const inicioSemana = localToUtc(
    mondayOfWeek(fechaHoy),
    "00:00",
    input.timezone
  );
  const finSemana = localToUtc(
    addDaysToDateString(mondayOfWeek(fechaHoy), 7),
    "00:00",
    input.timezone
  );

  const condicionesBarbero = input.barberoId
    ? [eq(citas.barberoId, input.barberoId)]
    : [];

  const citasHoy = await database
    .select({ estado: citas.estado, totalCentavos: citas.totalCentavos })
    .from(citas)
    .where(
      and(
        tenantFilter(input.barberiaId, citas.barberiaId),
        gte(citas.inicio, inicioDia.toISOString()),
        lt(citas.inicio, finDia.toISOString()),
        ...condicionesBarbero
      )
    );

  const completadasHoy = citasHoy.filter(
    (cita) => cita.estado === "completada"
  ).length;

  const ingresosHoyCentavos = citasHoy.reduce((total, cita) => {
    if (cita.estado && ESTADOS_CANCELADOS.has(cita.estado)) {
      return total;
    }
    return total + (cita.totalCentavos ?? 0);
  }, 0);

  const [semana] = await database
    .select({ value: count() })
    .from(citas)
    .where(
      and(
        tenantFilter(input.barberiaId, citas.barberiaId),
        gte(citas.inicio, inicioSemana.toISOString()),
        lt(citas.inicio, finSemana.toISOString()),
        ...condicionesBarbero
      )
    );

  const [proximaCita] = await database
    .select({
      inicio: citas.inicio,
      clienteNombre: clientes.nombre,
      barberoNombre: barberos.nombre,
    })
    .from(citas)
    .leftJoin(
      barberos,
      and(
        eq(barberos.id, citas.barberoId),
        eq(barberos.barberiaId, citas.barberiaId)
      )
    )
    .leftJoin(
      clientes,
      and(
        eq(clientes.id, citas.clienteId),
        eq(clientes.barberiaId, citas.barberiaId)
      )
    )
    .where(
      and(
        tenantFilter(input.barberiaId, citas.barberiaId),
        eq(citas.estado, "confirmada"),
        gte(citas.inicio, ahora.toISOString()),
        ...condicionesBarbero
      )
    )
    .orderBy(asc(citas.inicio))
    .limit(1);

  const proximasRows = await database
    .select({
      id: citas.id,
      inicio: citas.inicio,
      estado: citas.estado,
      clienteNombre: clientes.nombre,
      barberoNombre: barberos.nombre,
    })
    .from(citas)
    .leftJoin(
      barberos,
      and(
        eq(barberos.id, citas.barberoId),
        eq(barberos.barberiaId, citas.barberiaId)
      )
    )
    .leftJoin(
      clientes,
      and(
        eq(clientes.id, citas.clienteId),
        eq(clientes.barberiaId, citas.barberiaId)
      )
    )
    .where(
      and(
        tenantFilter(input.barberiaId, citas.barberiaId),
        gte(citas.inicio, inicioDia.toISOString()),
        ...condicionesBarbero
      )
    )
    .orderBy(asc(citas.inicio))
    .limit(6);

  const ids = proximasRows.map((row) => row.id);
  const serviciosRows =
    ids.length > 0
      ? await database
          .select({
            citaId: cita_servicios.citaId,
            nombre: cita_servicios.nombre,
          })
          .from(cita_servicios)
          .where(inArray(cita_servicios.citaId, ids))
          .orderBy(asc(cita_servicios.id))
      : [];

  const serviciosPorCita = new Map<string, string[]>();
  for (const servicio of serviciosRows) {
    const actuales = serviciosPorCita.get(servicio.citaId) ?? [];
    actuales.push(servicio.nombre);
    serviciosPorCita.set(servicio.citaId, actuales);
  }

  return {
    fechaHoy,
    citasHoy: citasHoy.length,
    completadasHoy,
    ingresosHoyCentavos,
    citasSemana: semana?.value ?? 0,
    proximaCita: proximaCita ?? null,
    proximas: proximasRows.map((row) => ({
      ...row,
      servicios: serviciosPorCita.get(row.id) ?? [],
    })),
  };
}
