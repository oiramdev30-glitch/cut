import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatLocalDateTime } from "@/lib/booking-dates";
import { BOOKING_TOKEN_COOKIE } from "@/lib/booking-types";
import { formatMxn } from "@/lib/format";
import { buildWhatsAppHref } from "@/lib/whatsapp";
import { getDatabase } from "@/server/db";
import {
  getBarberiaBySlug,
  getCitaByTokenHash,
} from "@/server/queries";
import { hashToken } from "@/server/tokens";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const barberia = await getBarberiaBySlug(slug, getDatabase());

  return {
    title: barberia
      ? `Cita confirmada | ${barberia.nombre}`
      : "Cita confirmada",
    robots: { index: false, follow: false },
  };
}

function ConfirmationSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="h-9 w-52 animate-pulse rounded bg-muted" />
      <div className="h-64 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

function MissingBooking({
  slug,
  nombre,
  telefono,
}: {
  slug: string;
  nombre: string;
  telefono: string | null;
}) {
  const whatsapp = buildWhatsAppHref(
    telefono,
    "Hola, acabo de hacer una reserva y no encuentro los detalles."
  );

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">
        No encontramos tu reserva
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>El enlace expiró o la reserva no está disponible</CardTitle>
          <CardDescription>
            Si acabas de reservar, vuelve a intentarlo o contacta a{" "}
            {nombre} para confirmar tu cita.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row">
          <Button asChild>
            <Link href={`/${slug}`}>Volver a reservar</Link>
          </Button>
          {whatsapp ? (
            <Button asChild variant="outline">
              <a href={whatsapp} target="_blank" rel="noreferrer">
                Escribir por WhatsApp
              </a>
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

async function ConfirmationContent({ params }: PageProps) {
  const { slug } = await params;
  const database = getDatabase();
  const barberia = await getBarberiaBySlug(slug, database);

  if (!barberia) {
    notFound();
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(BOOKING_TOKEN_COOKIE)?.value;

  if (!token) {
    return (
      <MissingBooking
        slug={slug}
        nombre={barberia.nombre}
        telefono={barberia.telefonoWhatsapp}
      />
    );
  }

  const cita = await getCitaByTokenHash(
    barberia.id,
    hashToken(token),
    database
  );

  if (!cita) {
    return (
      <MissingBooking
        slug={slug}
        nombre={barberia.nombre}
        telefono={barberia.telefonoWhatsapp}
      />
    );
  }

  const local = formatLocalDateTime(cita.inicio, cita.timezone);
  const whatsapp = buildWhatsAppHref(
    cita.telefonoWhatsapp,
    `Hola, acabo de reservar ${cita.servicioNombre ?? "una cita"} el ${local.label}.`
  );

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Reserva en línea
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Cita confirmada
        </h1>
        <p className="text-sm text-muted-foreground">
          Te esperamos en {cita.barberiaNombre}.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detalles de tu cita</CardTitle>
          <CardDescription>
            Guarda este enlace para cancelar si lo necesitas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4">
              <dt className="text-muted-foreground">Servicio</dt>
              <dd className="text-right font-medium">
                {cita.servicioNombre ?? "Servicio"}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-muted-foreground">Barbero</dt>
              <dd className="text-right font-medium">
                {cita.barberoNombre ?? "Cualquiera disponible"}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-muted-foreground">Fecha y hora</dt>
              <dd className="text-right font-medium">{local.label}</dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-t pt-3">
              <dt className="text-muted-foreground">Precio</dt>
              <dd className="text-right text-base font-semibold">
                {formatMxn(cita.totalCentavos ?? 0)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col gap-2 sm:flex-row">
            {whatsapp ? (
              <Button asChild variant="outline">
                <a href={whatsapp} target="_blank" rel="noreferrer">
                  Escribir por WhatsApp
                </a>
              </Button>
            ) : null}
            <Button asChild variant="ghost">
              <Link href={`/${slug}`}>Reservar otra cita</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 pt-6">
          <p className="text-sm text-muted-foreground">
            ¿No puedes asistir? Cancela tu cita desde este enlace.
          </p>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href={`/cancelar/${token}`}>Cancelar mi cita</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Page({ params }: PageProps) {
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <Suspense fallback={<ConfirmationSkeleton />}>
          <ConfirmationContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
