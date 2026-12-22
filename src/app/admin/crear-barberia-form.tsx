"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Globe,
  KeyRound,
  MessageCircle,
} from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { crearBarberiaAdminAction } from "./actions";
import type { AdminCrearFormState } from "./actions";

const initialState: AdminCrearFormState = {};

const PASOS = ["Nombre", "Enlace", "WhatsApp"] as const;

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function PasoNumero({ numero }: { numero: number }) {
  return (
    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-muted text-[11px] font-semibold tabular-nums text-brand-bright">
      {numero}
    </span>
  );
}

export function CrearBarberiaForm() {
  const [state, formAction, pending] = useActionState(
    crearBarberiaAdminAction,
    initialState
  );
  const [slug, setSlug] = useState("");
  const [copiado, setCopiado] = useState(false);
  const ultimoStateRef = useRef<AdminCrearFormState>(initialState);

  useEffect(() => {
    if (ultimoStateRef.current === state) {
      return;
    }
    ultimoStateRef.current = state;
    if (state.error) {
      toast.error(state.error);
    } else if (state.ok) {
      toast.success("Barbería creada.");
    }
  }, [state]);

  const path = state.token ? `/invitacion/${state.token}` : null;
  const vistaPrevia = `/${slug.trim() || "mi-barberia"}`;

  async function copiar() {
    if (!path) {
      return;
    }

    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopiado(true);
      toast.success("Enlace copiado.");
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
      toast.error("No pudimos copiar el enlace.");
    }
  }

  if (state.ok && path) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-6">
        <section className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-16 items-center justify-center rounded-full border border-status-confirmed/40 bg-status-confirmed-bg">
            <CheckCircle2
              className="size-8 text-status-confirmed"
              aria-hidden="true"
            />
          </span>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold">Barbería creada con éxito</h1>
            <p className="text-sm text-muted-foreground">
              {state.slug ? `/${state.slug}` : "La barbería"} quedó registrada y
              lista para activar a su dueño.
            </p>
          </div>
        </section>

        <section aria-label="Enlace de invitación">
          <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <header className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                Enlace de invitación del dueño
              </h2>
              <KeyRound
                className="size-4 shrink-0 text-brand-bright"
                aria-hidden="true"
              />
            </header>

            <div className="flex items-start gap-2 rounded-lg border border-barber-red/40 bg-barber-red-muted p-3">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-status-cancelled"
                aria-hidden="true"
              />
              <p className="text-sm text-status-cancelled">
                Este enlace se muestra una sola vez. Cópialo y envíaselo al
                dueño ahora antes de salir de esta pantalla.
              </p>
            </div>

            <div className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-secondary p-3">
              <Globe
                className="size-4 shrink-0 text-brand-bright"
                aria-hidden="true"
              />
              <span className="truncate font-mono text-sm">{path}</span>
            </div>

            {state.expiraAt ? (
              <p className="text-xs text-muted-foreground">
                Expira el {formatFecha(state.expiraAt)}.
              </p>
            ) : null}

            <Button
              type="button"
              className="min-h-12 w-full"
              onClick={copiar}
            >
              <Copy aria-hidden="true" />
              {copiado ? "Enlace copiado" : "Copiar enlace de invitación"}
            </Button>

            <Button
              asChild
              variant="outline"
              className="min-h-11 w-full border-border bg-secondary"
            >
              <Link href="/admin">
                <ArrowLeft aria-hidden="true" />
                Volver a barberías
              </Link>
            </Button>
          </article>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-brand-bright">
            Formulario en 3 pasos
          </span>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {PASOS.join(" · ")}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          <div className="h-1.5 rounded-full bg-brand" />
          <div className="h-1.5 rounded-full bg-brand" />
          <div className="h-1.5 rounded-full bg-brand" />
        </div>
      </div>

      <form action={formAction} className="space-y-4">
        <section
          aria-label="Paso 1: Nombre de la barbería"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-2">
            <PasoNumero numero={1} />
            <h2 className="text-base font-semibold">Nombre del negocio</h2>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-nombre" className="text-muted-foreground">
              Nombre visible para clientes
            </Label>
            <Input
              id="admin-nombre"
              name="nombre"
              placeholder="Ej. El Clásico Barbería"
              maxLength={120}
              className="min-h-11"
              required
            />
            {state.fieldErrors?.nombre ? (
              <p className="text-sm text-destructive">
                {state.fieldErrors.nombre}
              </p>
            ) : null}
          </div>
        </section>

        <section
          aria-label="Paso 2: Enlace público"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-2">
            <PasoNumero numero={2} />
            <h2 className="text-base font-semibold">Enlace público</h2>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-slug" className="text-muted-foreground">
              Identificador de la página
            </Label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">/</span>
              <Input
                id="admin-slug"
                name="slug"
                placeholder="mi-barberia"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                minLength={3}
                maxLength={40}
                className="min-h-11"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                required
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Solo minúsculas, números y guiones. Entre 3 y 40 caracteres.
            </p>
            {state.fieldErrors?.slug ? (
              <p className="text-sm text-destructive">
                {state.fieldErrors.slug}
              </p>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-secondary p-3">
            <span className="text-[11px] text-muted-foreground">
              Vista previa de la URL
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <Globe
                className="size-4 shrink-0 text-brand-bright"
                aria-hidden="true"
              />
              <span className="truncate text-sm text-brand-bright">
                {vistaPrevia}
              </span>
            </div>
          </div>
        </section>

        <section
          aria-label="Paso 3: WhatsApp del negocio"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-2">
            <PasoNumero numero={3} />
            <h2 className="text-base font-semibold">WhatsApp de contacto</h2>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-telefono" className="text-muted-foreground">
              Número con lada (México, opcional)
            </Label>
            <div className="relative flex items-center">
              <MessageCircle
                className="pointer-events-none absolute left-3 size-4 text-status-confirmed"
                aria-hidden="true"
              />
              <Input
                id="admin-telefono"
                name="telefono"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="33 1234 5678"
                className="min-h-11 pl-10"
              />
            </div>
            {state.fieldErrors?.telefono ? (
              <p className="text-sm text-destructive">
                {state.fieldErrors.telefono}
              </p>
            ) : null}
          </div>
        </section>

        {state.error ? (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}

        <Button type="submit" className="min-h-12 w-full" disabled={pending}>
          <CheckCircle2 aria-hidden="true" />
          {pending ? "Creando barbería..." : "Crear barbería"}
        </Button>
      </form>
    </div>
  );
}
