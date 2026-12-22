import { and, eq } from "drizzle-orm";

import {
  barberias,
  barberos,
  cita_servicios,
  citas,
  clientes,
} from "../../db/schema";
import type { Database } from "../db";
import { tenantFilter } from "../tenant";

export interface PublicCita {
  id: string;
  barberiaId: string;
  barberiaSlug: string;
  barberiaNombre: string;
  telefonoWhatsapp: string | null;
  direccion: string | null;
  logoPath: string | null;
  colorAcento: string | null;
  descripcion: string | null;
  instagram: string | null;
  clienteId: string | null;
  clienteNombre: string | null;
  timezone: string;
  inicio: string;
  fin: string;
  estado: string | null;
  totalCentavos: number | null;
  servicioNombre: string | null;
  barberoNombre: string | null;
}

const publicCitaSelection = {
  id: citas.id,
  barberiaId: citas.barberiaId,
  barberiaSlug: barberias.slug,
  barberiaNombre: barberias.nombre,
  telefonoWhatsapp: barberias.telefonoWhatsapp,
  direccion: barberias.direccion,
  logoPath: barberias.logoPath,
  colorAcento: barberias.colorAcento,
  descripcion: barberias.descripcion,
  instagram: barberias.instagram,
  clienteId: citas.clienteId,
  clienteNombre: clientes.nombre,
  timezone: barberias.timezone,
  inicio: citas.inicio,
  fin: citas.fin,
  estado: citas.estado,
  totalCentavos: citas.totalCentavos,
  servicioNombre: cita_servicios.nombre,
  barberoNombre: barberos.nombre,
};

function publicCitaQuery(database: Database) {
  return database
    .select(publicCitaSelection)
    .from(citas)
    .innerJoin(barberias, eq(barberias.id, citas.barberiaId))
    .leftJoin(
      barberos,
      and(
        eq(barberos.id, citas.barberoId),
        eq(barberos.barberiaId, citas.barberiaId)
      )
    )
    .leftJoin(cita_servicios, eq(cita_servicios.citaId, citas.id))
    .leftJoin(
      clientes,
      and(
        eq(clientes.id, citas.clienteId),
        eq(clientes.barberiaId, citas.barberiaId)
      )
    );
}

export async function getCitaByTokenHash(
  barberiaId: string,
  tokenHash: string,
  database: Database
): Promise<PublicCita | null> {
  const [row] = await publicCitaQuery(database)
    .where(
      tenantFilter(
        barberiaId,
        citas.barberiaId,
        eq(citas.tokenHash, tokenHash)
      )
    )
    .limit(1);

  return row ?? null;
}

export async function getCitaByTokenHashGlobal(
  tokenHash: string,
  database: Database
): Promise<PublicCita | null> {
  const [row] = await publicCitaQuery(database)
    .where(eq(citas.tokenHash, tokenHash))
    .limit(1);

  return row ?? null;
}
