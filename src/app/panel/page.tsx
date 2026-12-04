import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDatabase } from "@/server/db";
import { getPanelBarberia } from "@/server/panel";
import { getSessionContext, getSessionUser } from "@/server/session";

import { cerrarSesionAction } from "./actions";
import { CopyLinkButton } from "./copy-link-button";

export const metadata: Metadata = {
  title: "Panel",
  description: "Administra tu barbería.",
};

interface PageProps {
  searchParams: Promise<{ creada?: string | string[] }>;
}

const NAV_ITEMS = ["Agenda", "Servicios", "Barberos", "Horarios"];

function PanelSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="h-24 animate-pulse rounded-xl border bg-card" />
      <div className="h-32 animate-pulse rounded-xl border bg-card" />
      <div className="h-40 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

async function PanelContent({ searchParams }: PageProps) {
  const usuario = await getSessionUser();
  if (!usuario) {
    redirect("/login?next=/panel");
  }

  const context = await getSessionContext();
  if (!context) {
    redirect("/panel/nueva");
  }

  const barberia = await getPanelBarberia(context, getDatabase());
  if (!barberia) {
    redirect("/panel/nueva");
  }

  const params = await searchParams;
  const creada = Array.isArray(params.creada)
    ? params.creada[0]
    : params.creada;
  const recienCreada = creada === barberia.slug;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Panel</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {barberia.nombre}
          </h1>
          <p className="text-sm text-muted-foreground">{usuario.email}</p>
        </div>
        <form action={cerrarSesionAction}>
          <Button type="submit" variant="outline" size="sm">
            Salir
          </Button>
        </form>
      </header>

      <nav aria-label="Secciones del panel">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {NAV_ITEMS.map((item) => (
            <li key={item}>
              <span
                aria-disabled="true"
                title="Próximamente"
                className="flex h-10 items-center justify-center rounded-md border bg-card px-3 text-sm text-muted-foreground"
              >
                {item}
              </span>
            </li>
          ))}
        </ul>
      </nav>

      {recienCreada ? (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>Tu barbería está lista</CardTitle>
            <CardDescription>
              Comparte este enlace con tus clientes para que reserven en línea.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="rounded-md bg-muted px-3 py-2 text-sm font-medium break-all">
              /{barberia.slug}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href={`/${barberia.slug}`} target="_blank">
                  Abrir página pública
                </Link>
              </Button>
              <CopyLinkButton slug={barberia.slug} />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Enlace público</CardTitle>
          <CardDescription>
            Tus clientes entran aquí para reservar una cita.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="rounded-md bg-muted px-3 py-2 text-sm font-medium break-all">
            /{barberia.slug}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={`/${barberia.slug}`} target="_blank">
                Abrir página pública
              </Link>
            </Button>
            <CopyLinkButton slug={barberia.slug} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Agenda</CardTitle>
          <CardDescription>
            La agenda, los servicios y los horarios estarán disponibles en los
            siguientes pasos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Por ahora puedes compartir tu enlace público. Los clientes ya pueden
            reservar con los servicios y horarios que configures más adelante.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PanelPage({ searchParams }: PageProps) {
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">
        <Suspense fallback={<PanelSkeleton />}>
          <PanelContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
