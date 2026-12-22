import { AlertCircle, Scissors } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  PublicHeader,
  PublicHeaderSkeleton,
  PublicShell,
} from "@/app/_components/public-shell";
import { Skeleton } from "@/app/_components/skeleton";
import { formatLocalDateTime } from "@/lib/booking-dates";
import { GENERIC_CANCEL_MESSAGE } from "@/lib/booking-errors";
import { citaEstadoLabel } from "@/lib/cita-status";
import { formatMxn } from "@/lib/format";
import { logoPublicUrl } from "@/lib/logo-url";
import { buildWhatsAppHref } from "@/lib/whatsapp";
import { getDatabase } from "@/server/db";
import { getCitaByTokenHashGlobal } from "@/server/queries";
import { hashToken } from "@/server/tokens";

import { CancelForm } from "./cancel-form";

interface PageProps {
  params: Promise<{ token: string }>;
}

export const metadata: Metadata = {
  title: "Cancelar cita",
  robots: { index: false, follow: false },
};

function CancelSkeleton() {
  return (
    <PublicShell>
      <PublicHeaderSkeleton />
      <div className="flex flex-col gap-5 px-4 py-6" aria-hidden="true">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-64 w-full rounded-lg" />
        <Skeleton className="h-12 w-full rounded-md" />
      </div>
    </PublicShell>
  );
}

function estiloEstado(estado: string | null): string {
  switch (estado) {
    case "confirmada":
      return "bg-status-confirmed-bg text-status-confirmed";
    case "completada":
      return "bg-status-completed-bg text-status-completed";
    case "no_asistio":
      return "bg-status-noshow-bg text-status-noshow";
    default:
      return "bg-status-cancelled-bg text-status-cancelled";
  }
}

function InvalidToken() {
  return (
    <PublicShell>
      <main className="flex flex-1 items-center px-4 py-12">
        <article className="flex w-full flex-col items-center gap-4 rounded-lg border border-border bg-card p-6 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-status-cancelled bg-status-cancelled-bg">
            <AlertCircle
              className="size-6 text-status-cancelled"
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold">No pudimos encontrar tu cita</h1>
            <p className="text-sm text-muted-foreground text-pretty">
              {GENERIC_CANCEL_MESSAGE}
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-border bg-secondary px-4 text-sm font-semibold"
          >
            Volver al inicio
          </Link>
        </article>
      </main>
    </PublicShell>
  );
}

async function CancelContent({ params }: PageProps) {
  await connection();

  const { token } = await params;
  const cita = await getCitaByTokenHashGlobal(
    hashToken(token),
    getDatabase()
  );

  if (!cita) {
    return <InvalidToken />;
  }

  const local = formatLocalDateTime(cita.inicio, cita.timezone);
  const canCancel = cita.estado === "confirmada";
  const whatsapp = buildWhatsAppHref(
    cita.telefonoWhatsapp,
    "Hola, necesito ayuda con la cancelación de mi cita."
  );

  return (
    <PublicShell colorAcento={cita.colorAcento}>
      <PublicHeader
        nombre={cita.barberiaNombre}
        direccion={cita.direccion}
        whatsappHref={whatsapp}
        logoUrl={logoPublicUrl(cita.logoPath)}
        descripcion={cita.descripcion}
        instagram={cita.instagram}
      />

      <main className="flex flex-1 flex-col gap-6 px-4 py-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold">Tu cita</h1>
          <span
            role="status"
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium ${estiloEstado(cita.estado)}`}
          >
            <span
              className="size-1.5 rounded-full bg-current"
              aria-hidden="true"
            />
            {citaEstadoLabel(cita.estado)}
          </span>
        </div>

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
            <span className="text-[13px] text-muted-foreground">Barbero</span>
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

          {cita.clienteNombre ? (
            <div className="flex items-center justify-between gap-3 pt-3">
              <span className="text-[13px] text-muted-foreground">
                A nombre de
              </span>
              <span className="text-right text-sm">{cita.clienteNombre}</span>
            </div>
          ) : null}
        </article>

        <CancelForm
          token={token}
          barberiaSlug={cita.barberiaSlug}
          telefonoWhatsapp={cita.telefonoWhatsapp}
          canCancel={canCancel}
          resumen={`${local.label} · ${cita.servicioNombre ?? "tu cita"}`}
        />
      </main>
    </PublicShell>
  );
}

export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<CancelSkeleton />}>
      <CancelContent params={params} />
    </Suspense>
  );
}
