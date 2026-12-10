import { MapPin, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function iniciales(nombre: string): string {
  const palabras = nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (palabras.length === 0) {
    return "B";
  }

  return palabras.map((palabra) => palabra[0]?.toUpperCase() ?? "").join("");
}

interface PublicShellProps {
  children: ReactNode;
  className?: string;
}

export function PublicShell({ children, className }: PublicShellProps) {
  return (
    <div
      className={cn(
        "panel-theme min-h-dvh bg-background text-foreground",
        className
      )}
    >
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <div className="grid h-0.5 w-full grid-cols-2" aria-hidden="true">
          <div className="bg-brand" />
          <div className="bg-barber-red" />
        </div>
        {children}
      </div>
    </div>
  );
}

interface PublicHeaderProps {
  nombre: string;
  direccion?: string | null;
  whatsappHref?: string | null;
}

export function PublicHeader({
  nombre,
  direccion,
  whatsappHref,
}: PublicHeaderProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-border px-4 pt-6 pb-4">
      <div className="flex items-start gap-3">
        <div
          role="img"
          aria-label={`Logo de ${nombre}`}
          className="flex size-12 shrink-0 items-center justify-center rounded-full border border-brand/60 bg-brand-muted"
        >
          <span className="text-base font-semibold text-brand-bright">
            {iniciales(nombre)}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-base font-semibold text-balance">{nombre}</span>
          {direccion ? (
            <div className="flex items-start gap-1.5 text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="text-[13px] leading-snug text-pretty">
                {direccion}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-semibold text-status-confirmed transition-colors hover:bg-accent"
        >
          <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
          Escribir por WhatsApp
        </a>
      ) : null}
    </header>
  );
}

export function PublicHeaderSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 border-b border-border px-4 pt-6 pb-4"
      aria-hidden="true"
    >
      <div className="flex items-start gap-3">
        <div className="skeleton size-12 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-5 w-40 rounded" />
          <div className="skeleton h-4 w-56 rounded" />
        </div>
      </div>
      <div className="skeleton h-11 w-full rounded-md" />
    </div>
  );
}
