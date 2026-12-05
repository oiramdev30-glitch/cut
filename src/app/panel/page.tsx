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
import { getPrimerosPasos } from "@/server/queries/panel";

import { PanelShell } from "./_components/panel-shell";
import { requirePanel } from "./_lib/require-panel";
import { CopyLinkButton } from "./copy-link-button";

export const metadata: Metadata = {
  title: "Panel",
  description: "Administra tu barbería.",
};

interface PageProps {
  searchParams: Promise<{ creada?: string | string[] }>;
}

const CHECKS = [
  {
    key: "tieneServicios" as const,
    label: "Agrega al menos un servicio",
    description: "Tus clientes podrán elegir qué servicio reservar.",
    href: "/panel/servicios",
  },
  {
    key: "tieneHorarios" as const,
    label: "Define horarios de atención",
    description: "Indica los días y horas en que trabajas.",
    href: "/panel/horarios",
  },
  {
    key: "tieneWhatsapp" as const,
    label: "Configura tu WhatsApp",
    description: "Lo usaremos para confirmar citas con tus clientes.",
    href: "/panel/ajustes",
  },
];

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
  const { usuario, barberia, database } = await requirePanel();
  const pasos = await getPrimerosPasos(barberia.id, database);

  const params = await searchParams;
  const creada = Array.isArray(params.creada)
    ? params.creada[0]
    : params.creada;
  const recienCreada = creada === barberia.slug;

  return (
    <PanelShell
      active="panel"
      barberiaNombre={barberia.nombre}
      usuarioEmail={usuario.email}
    >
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
          <CardTitle>Primeros pasos</CardTitle>
          <CardDescription>
            Completa estos pasos para que tu página esté lista para reservar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {CHECKS.map((check) => {
              const done = pasos?.[check.key] ?? false;

              return (
                <li
                  key={check.key}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={
                        done
                          ? "mt-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground"
                          : "mt-0.5 size-5 rounded-full border"
                      }
                    >
                      {done ? "✓" : ""}
                    </span>
                    <div>
                      <p className="text-sm font-medium">{check.label}</p>
                      <p className="text-sm text-muted-foreground">
                        {check.description}
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link href={check.href}>
                      {done ? "Revisar" : "Configurar"}
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
          {pasos?.completo ? (
            <p className="mt-4 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
              Todo listo. Comparte tu enlace público para empezar a recibir
              reservas.
            </p>
          ) : null}
        </CardContent>
      </Card>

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
    </PanelShell>
  );
}

export default function PanelPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <PanelContent searchParams={searchParams} />
    </Suspense>
  );
}
