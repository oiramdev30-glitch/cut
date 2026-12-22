import { Bookmark, Check, MessageCircle, Plus, Scissors } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { CopyPathButton } from "@/app/_components/copy-path-button";
import { TarjetaLealtad } from "@/app/_components/tarjeta-lealtad";
import {
  PublicHeader,
  PublicHeaderSkeleton,
  PublicShell,
} from "@/app/_components/public-shell";
import { Skeleton } from "@/app/_components/skeleton";
import { formatLocalDateTime } from "@/lib/booking-dates";
import {
  BOOKING_TOKEN_COOKIE,
  TARJETA_TOKEN_COOKIE,
} from "@/lib/booking-types";
import { formatMxn } from "@/lib/format";
import { logoPublicUrl } from "@/lib/logo-url";
import { buildWhatsAppHref } from "@/lib/whatsapp";
import { getDatabase } from "@/server/db";
import {
  getBarberiaBySlug,
  getCitaByTokenHash,
} from "@/server/queries";
import {
  getProgresoLealtad,
  tarjetaAccesoCoincide,
} from "@/server/queries/lealtad";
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
    <PublicShell>
      <PublicHeaderSkeleton />
      <div className="flex flex-col gap-5 px-4 py-6" aria-hidden="true">
        <Skeleton className="mx-auto size-16 rounded-full" />
        <Skeleton className="mx-auto h-7 w-48" />
        <Skeleton className="h-64 w-full rounded-lg" />
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-44 w-full rounded-lg" />
      </div>
    </PublicShell>
  );
}

function MissingBooking({
  slug,
  nombre,
  telefono,
  direccion,
  logoUrl,
  colorAcento,
  descripcion,
  instagram,
}: {
  slug: string;
  nombre: string;
  telefono: string | null;
  direccion: string | null;
  logoUrl: string | null;
  colorAcento: string | null;
  descripcion: string | null;
  instagram: string | null;
}) {
  const whatsapp = buildWhatsAppHref(
    telefono,
    "Hola, acabo de hacer una reserva y no encuentro los detalles."
  );

  return (
    <PublicShell colorAcento={colorAcento}>
      <PublicHeader
        nombre={nombre}
        direccion={direccion}
        whatsappHref={whatsapp}
        logoUrl={logoUrl}
        descripcion={descripcion}
        instagram={instagram}
      />
      <main className="flex flex-1 flex-col gap-4 px-4 py-6">
        <h1 className="text-xl font-semibold">No encontramos tu reserva</h1>

        <article className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-base font-semibold">
            El enlace expiró o la reserva no está disponible
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Si acabas de reservar, vuelve a intentarlo o contacta a {nombre}{" "}
            para confirmar tu cita.
          </p>

          <div className="mt-4 flex flex-col gap-2">
            <Link
              href={`/${slug}`}
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-4 text-sm font-semibold text-primary-foreground"
            >
              Volver a reservar
            </Link>
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold text-status-confirmed"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                Escribir por WhatsApp
              </a>
            ) : null}
          </div>
        </article>
      </main>
    </PublicShell>
  );
}

async function ConfirmationContent({ params }: PageProps) {
  await connection();

  const { slug } = await params;
  const database = getDatabase();
  const barberia = await getBarberiaBySlug(slug, database);

  if (!barberia) {
    notFound();
  }

  const whatsappBarberia = buildWhatsAppHref(
    barberia.telefonoWhatsapp,
    `Hola, quiero información sobre una cita en ${barberia.nombre}.`
  );

  const cookieStore = await cookies();
  const token = cookieStore.get(BOOKING_TOKEN_COOKIE)?.value;

  const marca = {
    logoUrl: logoPublicUrl(barberia.logoPath),
    colorAcento: barberia.colorAcento,
    descripcion: barberia.descripcion,
    instagram: barberia.instagram,
  };

  if (!token) {
    return (
      <MissingBooking
        slug={slug}
        nombre={barberia.nombre}
        telefono={barberia.telefonoWhatsapp}
        direccion={barberia.direccion}
        {...marca}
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
        direccion={barberia.direccion}
        {...marca}
      />
    );
  }

  // La tarjeta es accesoria a la confirmación: si el módulo no está
  // disponible, la confirmación se muestra sin ella.
  const progresoLealtad = cita.clienteId
    ? await getProgresoLealtad(barberia.id, cita.clienteId, database).catch(
        () => null,
      )
    : null;
  const tokenTarjeta = cookieStore.get(TARJETA_TOKEN_COOKIE)?.value;
  const enlaceTarjeta =
    progresoLealtad &&
    tokenTarjeta &&
    cita.clienteId &&
    (await tarjetaAccesoCoincide(
      barberia.id,
      cita.clienteId,
      hashToken(tokenTarjeta),
      database,
    ).catch(() => false))
      ? `/tarjeta/${tokenTarjeta}`
      : null;

  const local = formatLocalDateTime(cita.inicio, cita.timezone);
  const whatsapp = buildWhatsAppHref(
    cita.telefonoWhatsapp,
    `Hola, acabo de reservar ${cita.servicioNombre ?? "una cita"} el ${local.label}.`
  );
  const rutaCancelar = `/cancelar/${token}`;

  return (
    <PublicShell colorAcento={barberia.colorAcento}>
      <PublicHeader
        nombre={barberia.nombre}
        direccion={barberia.direccion}
        whatsappHref={whatsappBarberia}
        logoUrl={marca.logoUrl}
        descripcion={marca.descripcion}
        instagram={marca.instagram}
      />

      <main className="flex flex-1 flex-col gap-6 px-4 py-6">
        <section
          aria-label="Confirmación de cita"
          className="flex flex-col items-center gap-3 text-center"
        >
          <div className="flex size-16 items-center justify-center rounded-full border border-status-confirmed bg-status-confirmed-bg">
            <Check
              className="size-8 text-status-confirmed"
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold text-balance">
              Cita confirmada
            </h1>
            <p className="text-sm text-muted-foreground text-pretty">
              Te esperamos en {cita.barberiaNombre}. No necesitas crear cuenta.
            </p>
          </div>
        </section>

        <section aria-label="Resumen de tu cita">
          <article className="divide-y divide-border rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3 pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <Scissors
                  className="size-4 shrink-0 text-brand-bright"
                  aria-hidden="true"
                />
                <span className="truncate text-base font-semibold">
                  {cita.servicioNombre ?? "Servicio"}
                </span>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-brand-bright">
                {formatMxn(cita.totalCentavos ?? 0)} MXN
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[13px] text-muted-foreground">
                Barbero
              </span>
              <span className="text-right text-sm">
                {cita.barberoNombre ?? "Cualquiera disponible"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[13px] text-muted-foreground">
                Fecha y hora
              </span>
              <div className="text-right">
                <span className="block text-sm font-semibold tabular-nums">
                  {local.label}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Hora local de la barbería
                </span>
              </div>
            </div>

            {cita.direccion ? (
              <div className="flex items-start justify-between gap-3 pt-3">
                <span className="shrink-0 text-[13px] text-muted-foreground">
                  Dirección
                </span>
                <span className="text-right text-[13px] text-pretty">
                  {cita.direccion}
                </span>
              </div>
            ) : null}
          </article>
        </section>

        <section aria-label="Enlace para gestionar tu cita">
          <article className="flex flex-col gap-3 rounded-lg border border-brand/60 bg-brand-muted p-4">
            <div className="flex items-start gap-2 text-brand-bright">
              <Bookmark className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <p className="text-sm text-pretty">
                Guarda este enlace para cancelar o cambiar tu cita
              </p>
            </div>

            <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-card p-2 pl-3">
              <span className="truncate text-[13px] text-muted-foreground">
                {rutaCancelar}
              </span>
              <CopyPathButton path={rutaCancelar} />
            </div>
          </article>
        </section>

        {progresoLealtad ? (
          <section aria-label="Tu tarjeta de lealtad" className="space-y-3">
            <TarjetaLealtad
              barberiaNombre={cita.barberiaNombre}
              logoUrl={marca.logoUrl}
              clienteNombre={cita.clienteNombre}
              metaCortes={progresoLealtad.metaCortes}
              sellosSinCanjear={progresoLealtad.sellosSinCanjear}
              premioTexto={progresoLealtad.premioTexto}
              colorTarjeta={progresoLealtad.colorTarjeta}
              iconoSello={progresoLealtad.iconoSello}
              listoParaCanje={progresoLealtad.listoParaCanje}
            />
            {enlaceTarjeta ? (
              <article className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
                <p className="text-sm text-pretty">
                  Guarda este enlace privado para ver tu tarjeta cuando
                  quieras. Solo tú puedes abrirlo.
                </p>
                <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-secondary p-2 pl-3">
                  <span className="truncate text-[13px] text-muted-foreground">
                    {enlaceTarjeta}
                  </span>
                  <CopyPathButton path={enlaceTarjeta} label="Copiar enlace" />
                </div>
              </article>
            ) : null}
          </section>
        ) : null}

        <section aria-label="Acciones siguientes" className="flex flex-col gap-2">
          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md border border-status-confirmed bg-status-confirmed-bg px-4 text-sm font-semibold text-status-confirmed"
            >
              <MessageCircle className="size-5" aria-hidden="true" />
              Escribir por WhatsApp a la barbería
            </a>
          ) : null}

          <Link
            href={`/${slug}`}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="size-5" aria-hidden="true" />
            Reservar otra cita
          </Link>
        </section>
      </main>
    </PublicShell>
  );
}

export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<ConfirmationSkeleton />}>
      <ConfirmationContent params={params} />
    </Suspense>
  );
}
