import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache, Suspense } from "react";

import { PublicNotices } from "@/app/_components/public-notices";
import {
  PublicHeader,
  PublicHeaderSkeleton,
  PublicShell,
} from "@/app/_components/public-shell";
import { Skeleton } from "@/app/_components/skeleton";
import { buildDateStrip } from "@/lib/booking-dates";
import { logoPublicUrl } from "@/lib/logo-url";
import { now, utcToLocal } from "@/lib/time";
import { buildWhatsAppHref } from "@/lib/whatsapp";
import { getDatabase } from "@/server/db";
import {
  getBarberiaBySlug,
  listAvisosVigentes,
  listBarberos,
  listBarberosPorServicio,
  listServicios,
} from "@/server/queries";

import { BookingFlow } from "./booking-flow";

interface PageProps {
  params: Promise<{ slug: string }>;
}

const getBarberia = cache((slug: string) =>
  getBarberiaBySlug(slug, getDatabase())
);

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const barberia = await getBarberia(slug);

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
    <PublicShell>
      <PublicHeaderSkeleton />
      <div className="flex flex-col gap-6 px-4 pt-4 pb-36" aria-hidden="true">
        <div className="space-y-3">
          <Skeleton className="h-6 w-40" />
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-[68px] w-full rounded-lg" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-6 w-36" />
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 9 }, (_, index) => (
              <Skeleton key={index} className="h-11 rounded-md" />
            ))}
          </div>
        </div>
      </div>
    </PublicShell>
  );
}

async function BookingContent({ params }: PageProps) {
  await connection();

  const { slug } = await params;
  const database = getDatabase();
  const barberia = await getBarberia(slug);

  if (!barberia) {
    notFound();
  }

  const ahora = now();

  const [servicios, barberos, barberosPorServicio, avisosVigentes] =
    await Promise.all([
      listServicios(barberia.id, database),
      listBarberos(barberia.id, database),
      listBarberosPorServicio(barberia.id, database),
      listAvisosVigentes(barberia.id, database, ahora),
    ]);

  const todayLocal = utcToLocal(ahora, barberia.timezone).fecha;
  const dates = buildDateStrip(todayLocal, barberia.anticipacionMaxDias);
  const whatsappHref = buildWhatsAppHref(
    barberia.telefonoWhatsapp,
    `Hola, quiero información sobre una cita en ${barberia.nombre}.`
  );

  return (
    <PublicShell colorAcento={barberia.colorAcento}>
      <PublicHeader
        nombre={barberia.nombre}
        direccion={barberia.direccion}
        whatsappHref={whatsappHref}
        logoUrl={logoPublicUrl(barberia.logoPath)}
        descripcion={barberia.descripcion}
        instagram={barberia.instagram}
      />
      <PublicNotices
        avisos={avisosVigentes.map((aviso) => ({
          id: aviso.id,
          texto: aviso.texto,
          tipo: aviso.tipo,
        }))}
      />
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
    </PublicShell>
  );
}

export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<BookingSkeleton />}>
      <BookingContent params={params} />
    </Suspense>
  );
}
