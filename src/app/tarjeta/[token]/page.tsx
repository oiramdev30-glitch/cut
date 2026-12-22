import { CreditCard } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { TarjetaLealtad } from "@/app/_components/tarjeta-lealtad";
import {
  PublicHeaderSkeleton,
  PublicShell,
} from "@/app/_components/public-shell";
import { Skeleton } from "@/app/_components/skeleton";
import { logoPublicUrl } from "@/lib/logo-url";
import { getDatabase } from "@/server/db";
import { getTarjetaPorTokenHash } from "@/server/queries/lealtad";
import { hashToken } from "@/server/tokens";

export const metadata: Metadata = {
  title: "Tu tarjeta de lealtad",
  description: "Consulta los sellos de tu tarjeta de lealtad.",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ token: string }>;
}

function TarjetaSkeleton() {
  return (
    <PublicShell>
      <PublicHeaderSkeleton />
      <div className="flex flex-col gap-4 px-4 py-6" aria-hidden="true">
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
    </PublicShell>
  );
}

/** Mensaje genérico: un token inválido nunca revela datos de ningún cliente. */
function EnlaceInvalido() {
  return (
    <PublicShell>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <section className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center">
          <div className="flex size-14 items-center justify-center rounded-full border border-status-noshow/40 bg-status-noshow-bg">
            <CreditCard
              className="size-7 text-status-noshow"
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-base font-semibold">
              Este enlace no es válido
            </h1>
            <p className="text-sm text-pretty text-muted-foreground">
              Revisa que lo hayas copiado completo o pide uno nuevo en tu
              próxima visita a la barbería.
            </p>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}

async function TarjetaContent({ params }: PageProps) {
  await connection();

  const { token } = await params;
  // Cualquier fallo (token inválido o módulo aún no disponible) muestra el
  // mismo mensaje genérico, sin revelar datos.
  const tarjeta = await getTarjetaPorTokenHash(
    hashToken(token),
    getDatabase(),
  ).catch(() => null);

  if (!tarjeta) {
    return <EnlaceInvalido />;
  }

  return (
    <PublicShell>
      <main className="flex flex-1 flex-col gap-5 px-4 py-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">Tu tarjeta de lealtad</h1>
          <p className="text-sm text-pretty text-muted-foreground">
            Así va tu progreso en {tarjeta.barberiaNombre}. Muestra esta
            tarjeta al llegar a tu próxima cita.
          </p>
        </div>

        <TarjetaLealtad
          barberiaNombre={tarjeta.barberiaNombre}
          logoUrl={logoPublicUrl(tarjeta.logoPath)}
          clienteNombre={tarjeta.clienteNombre}
          metaCortes={tarjeta.metaCortes}
          sellosSinCanjear={tarjeta.sellosSinCanjear}
          premioTexto={tarjeta.premioTexto}
          colorTarjeta={tarjeta.colorTarjeta}
          iconoSello={tarjeta.iconoSello}
          listoParaCanje={tarjeta.listoParaCanje}
        />

        <p className="text-center text-[13px] text-muted-foreground text-pretty">
          Este enlace es privado: guárdalo y no lo compartas.
        </p>
      </main>
    </PublicShell>
  );
}

export default function TarjetaPage({ params }: PageProps) {
  return (
    <Suspense fallback={<TarjetaSkeleton />}>
      <TarjetaContent params={params} />
    </Suspense>
  );
}
