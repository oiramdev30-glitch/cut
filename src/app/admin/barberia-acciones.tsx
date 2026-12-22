"use client";

import {
  AlertTriangle,
  CalendarDays,
  Copy,
  ExternalLink,
  KeyRound,
  Pause,
  Play,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { AdminBarberiaFila } from "@/server/queries/admin";

import {
  cambiarEstadoAction,
  generarInvitacionAction,
  revocarInvitacionAction,
} from "./actions";

const ESTADO_META: Record<
  AdminBarberiaFila["estado"],
  { label: string; className: string; dot: string }
> = {
  pendiente: {
    label: "Pendiente",
    className: "border-status-noshow/40 bg-status-noshow-bg text-status-noshow",
    dot: "bg-status-noshow",
  },
  activa: {
    label: "Activa",
    className:
      "border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed",
    dot: "bg-status-confirmed",
  },
  suspendida: {
    label: "Suspendida",
    className:
      "border-status-cancelled/40 bg-status-cancelled-bg text-status-cancelled",
    dot: "bg-status-cancelled",
  },
};

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

interface BarberiaAccionesProps {
  barberia: AdminBarberiaFila;
}

export function BarberiaAcciones({ barberia }: BarberiaAccionesProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [expiraAt, setExpiraAt] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [confirmarCambio, setConfirmarCambio] = useState(false);

  function generar() {
    setError(null);
    setPath(null);
    setCopiado(false);

    startTransition(async () => {
      const result = await generarInvitacionAction(barberia.id);
      if (!result.ok || !result.token) {
        const mensajeError =
          result.error ?? "No pudimos generar la invitación.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }

      toast.success("Enlace de invitación generado.");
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
        const mensajeError =
          result.error ?? "No pudimos revocar la invitación.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }

      toast.success("Invitación revocada.");
      setPath(null);
      setExpiraAt(null);
    });
  }

  function cambiar(activa: boolean): Promise<boolean> {
    setError(null);
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const result = await cambiarEstadoAction(barberia.id, activa);
        if (!result.ok) {
          const mensajeError =
            result.error ?? "No pudimos cambiar el estado.";
          setError(mensajeError);
          toast.error(mensajeError);
          resolve(false);
          return;
        }
        toast.success(
          activa ? "Barbería reactivada." : "Barbería suspendida.",
        );
        resolve(true);
      });
    });
  }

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

  const estado = ESTADO_META[barberia.estado];

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h3 className="truncate text-base font-semibold">{barberia.nombre}</h3>
          <p className="truncate text-sm text-brand-bright">/{barberia.slug}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${estado.className}`}
        >
          <span
            className={`size-1.5 rounded-full ${estado.dot}`}
            aria-hidden="true"
          />
          {estado.label}
        </span>
      </header>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Users className="size-3.5 shrink-0" aria-hidden="true" />
          {barberia.cantidadBarberos} barbero(s)
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 tabular-nums">
          <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
          {barberia.citasUltimoMes} cita(s)/mes
        </span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{barberia.cantidadServicios} servicio(s)</span>
      </div>

      <p className="text-xs text-muted-foreground">
        Plan <span className="font-medium text-foreground">{barberia.plan}</span>
        {" · "}
        {barberia.venceAt
          ? `Vence el ${formatFecha(barberia.venceAt)}`
          : "Sin vencimiento"}
      </p>

      <footer className="flex flex-wrap gap-2 border-t border-border pt-3">
        <Button asChild size="sm" className="min-h-11 flex-1">
          <Link href={`/admin/barberias/${barberia.id}`}>Ver detalle</Link>
        </Button>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="min-h-11 flex-1 border-border bg-secondary text-foreground hover:bg-accent"
        >
          <Link href={`/${barberia.slug}`} target="_blank">
            <ExternalLink aria-hidden="true" />
            Ver página
          </Link>
        </Button>

        {barberia.estado === "pendiente" ? (
          <Button
            type="button"
            size="sm"
            className="min-h-11 flex-1"
            disabled={pending}
            onClick={generar}
          >
            <KeyRound aria-hidden="true" />
            {barberia.invitacionDueno === "pendiente" ? "Nuevo enlace" : "Invitación"}
          </Button>
        ) : null}

        {barberia.invitacionDueno === "pendiente" ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11 flex-1 border-border bg-secondary text-foreground hover:bg-accent"
            disabled={pending}
            onClick={revocar}
          >
            Revocar
          </Button>
        ) : null}

        {barberia.estado === "suspendida" ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11 flex-1 border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed hover:bg-status-confirmed-bg/80"
            disabled={pending}
            onClick={() => setConfirmarCambio(true)}
          >
            <Play aria-hidden="true" />
            Reactivar
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11 flex-1 border-status-cancelled/40 bg-status-cancelled-bg text-status-cancelled hover:bg-status-cancelled-bg/80"
            disabled={pending}
            onClick={() => setConfirmarCambio(true)}
          >
            <Pause aria-hidden="true" />
            Suspender
          </Button>
        )}
      </footer>

      {path ? (
        <div className="space-y-2 rounded-xl border border-border bg-secondary p-3">
          <div className="flex items-start gap-2 rounded-lg border border-barber-red/40 bg-barber-red-muted p-2">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-status-cancelled"
              aria-hidden="true"
            />
            <p className="text-xs text-status-cancelled">
              Este enlace se muestra una sola vez. Cópialo y compártelo ahora.
            </p>
          </div>
          <p className="break-all font-mono text-sm text-brand-bright">
            {path}
          </p>
          {expiraAt ? (
            <p className="text-xs text-muted-foreground">
              Expira el {formatFecha(expiraAt)}.
            </p>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11 w-full border-border bg-secondary"
            onClick={copiar}
          >
            <Copy aria-hidden="true" />
            {copiado ? "Enlace copiado" : "Copiar enlace"}
          </Button>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirmarCambio}
        onOpenChange={setConfirmarCambio}
        variante={barberia.estado === "suspendida" ? "exito" : "peligro"}
        titulo={
          barberia.estado === "suspendida"
            ? "¿Reactivar esta barbería?"
            : "¿Suspender esta barbería?"
        }
        texto={
          barberia.estado === "suspendida"
            ? "Volverá a recibir reservas en línea."
            : "Dejará de aceptar reservas. Sus datos y su página se conservan."
        }
        textoConfirmar={
          barberia.estado === "suspendida" ? "Sí, reactivar" : "Sí, suspender"
        }
        textoCargando="Guardando..."
        cargando={pending}
        onConfirm={async () => cambiar(barberia.estado === "suspendida")}
      />
    </article>
  );
}
