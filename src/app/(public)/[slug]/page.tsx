import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { buildDateStrip } from "@/lib/booking-dates";
import { now, utcToLocal } from "@/lib/time";
import { getDatabase } from "@/server/db";
import {
  getBarberiaBySlug,
  listBarberos,
  listBarberosPorServicio,
  listServicios,
} from "@/server/queries";

import { BookingFlow } from "./booking-flow";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const barberia = await getBarberiaBySlug(slug, getDatabase());

  if (!barberia) {
    return { title: "Barbería no encontrada" };
  }

  return {
    title: `${barberia.nombre} | Reserva tu cita`,
    description: `Reserva tu cita en ${barberia.nombre}.`,
  };
}

function BookingSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="space-y-2">
        <div className="h-4 w-28 animate-pulse rounded bg-muted" />
        <div className="h-9 w-56 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
      </div>
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="h-40 animate-pulse rounded-xl border bg-card"
        />
      ))}
    </div>
  );
}

async function BookingContent({ params }: PageProps) {
  const { slug } = await params;
  const database = getDatabase();
  const barberia = await getBarberiaBySlug(slug, database);

  if (!barberia) {
    notFound();
  }

  const [servicios, barberos, barberosPorServicio] = await Promise.all([
    listServicios(barberia.id, database),
    listBarberos(barberia.id, database),
    listBarberosPorServicio(barberia.id, database),
  ]);

  const todayLocal = utcToLocal(now(), barberia.timezone).fecha;
  const dates = buildDateStrip(todayLocal, barberia.anticipacionMaxDias);

  return (
    <BookingFlow
      barberia={{
        slug: barberia.slug,
        nombre: barberia.nombre,
        timezone: barberia.timezone,
      }}
      servicios={servicios.map((servicio) => ({
        id: servicio.id,
        nombre: servicio.nombre,
        duracionMin: servicio.duracionMin,
        precioCentavos: servicio.precioCentavos,
      }))}
      barberos={barberos.map((barbero) => ({
        id: barbero.id,
        nombre: barbero.nombre,
      }))}
      barberosPorServicio={barberosPorServicio}
      dates={dates}
    />
  );
}

export default function Page({ params }: PageProps) {
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <Suspense fallback={<BookingSkeleton />}>
          <BookingContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
