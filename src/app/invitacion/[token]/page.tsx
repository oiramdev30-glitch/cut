import { AlertCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  iniciales,
  PublicShell,
} from "@/app/_components/public-shell";
import { Skeleton } from "@/app/_components/skeleton";
import { Button } from "@/components/ui/button";
import { getInvitacionPorToken } from "@/server/actions/invitaciones";
import { getDatabase } from "@/server/db";
import { getSessionUser } from "@/server/session";

import { AceptarForm } from "./aceptar-form";
import { RegistroInvitacionForm } from "./registro-form";

export const metadata: Metadata = {
  title: "Invitación",
  description: "Acepta la invitación para unirte a una barbería.",
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ token: string }>;
}

function InvitacionSkeleton() {
  return (
    <PublicShell>
      <main
        className="flex flex-1 flex-col justify-center gap-6 px-4 py-10"
        aria-hidden="true"
      >
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="size-14 rounded-full" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-56 w-full rounded-lg" />
      </main>
    </PublicShell>
  );
}

export default function InvitacionPage({ params }: PageProps) {
  return (
    <Suspense fallback={<InvitacionSkeleton />}>
      <InvitacionContent params={params} />
    </Suspense>
  );
}

async function InvitacionContent({ params }: PageProps) {
  await connection();

  const { token } = await params;
  const database = getDatabase();
  const invitacion = await getInvitacionPorToken(token, database);
  const usuario = await getSessionUser();

  if (!invitacion) {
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
              <h1 className="text-xl font-semibold">Invitación no válida</h1>
              <p className="text-sm text-muted-foreground text-pretty">
                El enlace expiró, ya se usó o fue revocado. Pide uno nuevo al
                dueño.
              </p>
            </div>
            <Button asChild variant="outline" className="min-h-11 w-full">
              <Link href="/login">Ir a iniciar sesión</Link>
            </Button>
          </article>
        </main>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <main className="flex flex-1 flex-col justify-center gap-6 px-4 py-10">
        <header className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-14 items-center justify-center rounded-full border border-brand/60 bg-brand-muted">
            <span className="text-base font-semibold text-brand-bright">
              {iniciales(invitacion.barberiaNombre)}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-brand-bright">
              Invitación a {invitacion.barberiaNombre}
            </span>
            <h1 className="text-xl font-semibold text-balance">
              {usuario ? "Acepta tu invitación" : "Bienvenido, crea tu acceso"}
            </h1>
            <p className="text-[13px] text-muted-foreground text-pretty">
              {usuario
                ? `Te invitaron como ${invitacion.barberoNombre}.`
                : "Configura tu contraseña para comenzar a administrar tu agenda."}
            </p>
          </div>
        </header>

        <div className="rounded-lg border border-border bg-card p-4">
          {usuario ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Sesión iniciada como {usuario.email}.
              </p>
              <AceptarForm token={token} />
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Crea una cuenta para aceptar la invitación. Solo puedes
                registrarte desde un enlace de invitación válido.
              </p>
              <RegistroInvitacionForm token={token} />
            </div>
          )}
        </div>
      </main>
    </PublicShell>
  );
}
