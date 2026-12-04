import type { Metadata } from "next";
import Link from "next/link";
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
import { GENERIC_CANCEL_MESSAGE } from "@/lib/booking-errors";
import { citaEstadoLabel } from "@/lib/cita-status";
import { formatMxn } from "@/lib/format";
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
    <div className="space-y-5" aria-hidden="true">
      <div className="h-8 w-44 animate-pulse rounded bg-muted" />
      <div className="h-64 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

function InvalidToken() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        No pudimos encontrar esta cita
      </h1>
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            {GENERIC_CANCEL_MESSAGE}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

async function CancelContent({ params }: PageProps) {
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

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Cancelación de cita
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {cita.barberiaNombre}
        </h1>
        <p className="text-sm text-muted-foreground">
          Estado: {citaEstadoLabel(cita.estado)}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detalles de tu cita</CardTitle>
          <CardDescription>
            Revisa la información antes de cancelar.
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

          <CancelForm
            token={token}
            barberiaSlug={cita.barberiaSlug}
            telefonoWhatsapp={cita.telefonoWhatsapp}
            canCancel={canCancel}
          />
        </CardContent>
      </Card>

      <Button asChild variant="ghost">
        <Link href={`/${cita.barberiaSlug}`}>
          Volver a {cita.barberiaNombre}
        </Link>
      </Button>
    </div>
  );
}

export default function Page({ params }: PageProps) {
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-xl">
        <Suspense fallback={<CancelSkeleton />}>
          <CancelContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}
