"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminBarberiaResumen } from "@/server/queries/admin";

import {
  cambiarEstadoAction,
  generarInvitacionAction,
  revocarInvitacionAction,
} from "./actions";

const ESTADO_LABEL: Record<AdminBarberiaResumen["estado"], string> = {
  pendiente: "Pendiente del dueño",
  activa: "Activa",
  suspendida: "Suspendida",
};

const ESTADO_VARIANT: Record<
  AdminBarberiaResumen["estado"],
  "default" | "secondary" | "destructive"
> = {
  pendiente: "secondary",
  activa: "default",
  suspendida: "destructive",
};

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

interface BarberiaAccionesProps {
  barberia: AdminBarberiaResumen;
}

export function BarberiaAcciones({ barberia }: BarberiaAccionesProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [expiraAt, setExpiraAt] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  function generar() {
    setError(null);
    setPath(null);
    setCopiado(false);

    startTransition(async () => {
      const result = await generarInvitacionAction(barberia.id);
      if (!result.ok || !result.token) {
        setError(result.error ?? "No pudimos generar la invitación.");
        return;
      }

      setPath(`/invitacion/${result.token}`);
      setExpiraAt(result.expiraAt ?? null);
    });
  }

  function revocar() {
    setError(null);
    setCopiado(false);

    startTransition(async () => {
      const result = await revocarInvitacionAction(barberia.id);
      if (!result.ok) {
        setError(result.error ?? "No pudimos revocar la invitación.");
        return;
      }

      setPath(null);
      setExpiraAt(null);
    });
  }

  function cambiar(activa: boolean) {
    const mensaje = activa
      ? "¿Reactivar esta barbería? Volverá a recibir reservas."
      : "¿Suspender esta barbería? Dejará de aceptar reservas.";
    if (!window.confirm(mensaje)) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await cambiarEstadoAction(barberia.id, activa);
      if (!result.ok) {
        setError(result.error ?? "No pudimos cambiar el estado.");
      }
    });
  }

  async function copiar() {
    if (!path) {
      return;
    }

    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="font-medium">{barberia.nombre}</p>
          <p className="text-sm text-muted-foreground">/{barberia.slug}</p>
        </div>
        <Badge variant={ESTADO_VARIANT[barberia.estado]}>
          {ESTADO_LABEL[barberia.estado]}
        </Badge>
      </div>

      <p className="mt-2 text-sm text-muted-foreground">
        {barberia.cantidadBarberos} barbero(s) activo(s) ·{" "}
        {barberia.citasUltimoMes} cita(s) en los últimos 30 días
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={`/${barberia.slug}`} target="_blank">
            Ver página
          </Link>
        </Button>

        {barberia.estado === "pendiente" ? (
          <Button type="button" size="sm" disabled={pending} onClick={generar}>
            {barberia.invitacionPendiente
              ? "Generar nuevo enlace"
              : "Generar enlace del dueño"}
          </Button>
        ) : null}

        {barberia.invitacionPendiente ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={revocar}
          >
            Revocar invitación
          </Button>
        ) : null}

        {barberia.estado === "suspendida" ? (
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => cambiar(true)}
          >
            Reactivar
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={pending}
            onClick={() => cambiar(false)}
          >
            Suspender
          </Button>
        )}
      </div>

      {path ? (
        <div className="mt-3 space-y-2 rounded-md border bg-muted/40 p-3">
          <p className="text-sm font-medium">Enlace del dueño</p>
          <p className="break-all text-sm">{path}</p>
          {expiraAt ? (
            <p className="text-xs text-muted-foreground">
              Expira el {formatFecha(expiraAt)}.
            </p>
          ) : null}
          <Button type="button" size="sm" variant="outline" onClick={copiar}>
            {copiado ? "Enlace copiado" : "Copiar enlace"}
          </Button>
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
