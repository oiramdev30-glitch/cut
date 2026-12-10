"use client";

import { AlertTriangle, Copy, KeyRound, Pause, Play } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parsePesosToCentavos } from "@/lib/money";
import type { AdminBarberiaDetalle } from "@/server/queries/admin";

import {
  cambiarEstadoAction,
  cambiarPlanAction,
  generarInvitacionAction,
  registrarPagoAction,
  revocarInvitacionAction,
} from "../../actions";

const PLANES = [
  { value: "prueba", label: "Prueba" },
  { value: "basico", label: "Básico" },
  { value: "pro", label: "Pro" },
] as const;

const PAGOS = [
  { value: "pendiente", label: "Pendiente" },
  { value: "pagado", label: "Pagado" },
  { value: "exento", label: "Exento" },
] as const;

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function estadoInvitacionLabel(estado: AdminBarberiaDetalle["invitacionDueno"]) {
  switch (estado) {
    case "pendiente":
      return "Invitación pendiente";
    case "usada":
      return "Invitación usada";
    case "vencida":
      return "Invitación vencida";
    case "revocada":
      return "Invitación revocada";
    default:
      return "Sin invitación registrada";
  }
}

interface AdminAccionesDetalleProps {
  barberia: AdminBarberiaDetalle;
}

export function AdminAccionesDetalle({ barberia }: AdminAccionesDetalleProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [plan, setPlan] = useState(barberia.plan);
  const [pagoEstado, setPagoEstado] = useState(barberia.pagoEstado);
  const [monto, setMonto] = useState(
    barberia.montoCentavos === null
      ? ""
      : (barberia.montoCentavos / 100).toFixed(2).replace(/\.00$/, "")
  );
  const [vence, setVence] = useState(
    barberia.venceAt ? barberia.venceAt.slice(0, 10) : ""
  );

  const [path, setPath] = useState<string | null>(null);
  const [expiraAt, setExpiraAt] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  function guardarPlan() {
    setError(null);
    startTransition(async () => {
      const result = await cambiarPlanAction(barberia.id, plan);
      if (!result.ok) {
        setError(result.error ?? "No pudimos cambiar el plan.");
      }
    });
  }

  function guardarPago() {
    setError(null);

    const montoCentavos = monto.trim()
      ? parsePesosToCentavos(monto)
      : null;
    if (monto.trim() && montoCentavos === null) {
      setError("Escribe un monto válido en pesos.");
      return;
    }

    startTransition(async () => {
      const result = await registrarPagoAction(
        barberia.id,
        pagoEstado,
        montoCentavos,
        vence.trim() ? vence.trim() : null
      );
      if (!result.ok) {
        setError(result.error ?? "No pudimos registrar el pago.");
      }
    });
  }

  function generar() {
    setError(null);
    setCopiado(false);
    setPath(null);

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
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-base font-semibold">Plan y pago</h2>

        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-40 flex-1 space-y-1 text-xs text-muted-foreground">
            Plan
            <select
              value={plan}
              onChange={(event) =>
                setPlan(event.target.value as AdminBarberiaDetalle["plan"])
              }
              className="h-11 w-full rounded-md border border-input bg-secondary px-3 text-sm text-foreground"
            >
              {PLANES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="button"
            className="min-h-11"
            disabled={pending}
            onClick={guardarPlan}
          >
            Guardar plan
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <label className="space-y-1 text-xs text-muted-foreground">
            Estado de pago
            <select
              value={pagoEstado}
              onChange={(event) =>
                setPagoEstado(
                  event.target.value as AdminBarberiaDetalle["pagoEstado"]
                )
              }
              className="h-11 w-full rounded-md border border-input bg-secondary px-3 text-sm text-foreground"
            >
              {PAGOS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs text-muted-foreground">
            Monto (MXN)
            <Input
              inputMode="decimal"
              value={monto}
              onChange={(event) => setMonto(event.target.value)}
              placeholder="0"
              className="h-11 bg-secondary"
            />
          </label>

          <label className="space-y-1 text-xs text-muted-foreground">
            Vence el
            <Input
              type="date"
              value={vence}
              onChange={(event) => setVence(event.target.value)}
              className="h-11 bg-secondary"
            />
          </label>
        </div>

        <Button
          type="button"
          className="min-h-11 w-full sm:w-auto"
          disabled={pending}
          onClick={guardarPago}
        >
          Registrar pago
        </Button>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Invitación del dueño</h2>
          <span className="text-xs text-muted-foreground">
            {estadoInvitacionLabel(barberia.invitacionDueno)}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="min-h-11 flex-1"
            disabled={pending}
            onClick={generar}
          >
            <KeyRound aria-hidden="true" />
            {barberia.invitacionDueno === "pendiente"
              ? "Regenerar enlace"
              : "Generar enlace"}
          </Button>
          {barberia.invitacionDueno === "pendiente" ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 border-border bg-secondary"
              disabled={pending}
              onClick={revocar}
            >
              Revocar
            </Button>
          ) : null}
        </div>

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
              variant="outline"
              className="min-h-11 w-full border-border bg-secondary"
              onClick={copiar}
            >
              <Copy aria-hidden="true" />
              {copiado ? "Enlace copiado" : "Copiar enlace"}
            </Button>
          </div>
        ) : null}
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-base font-semibold">Estado de la barbería</h2>
        {barberia.activa ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full border-status-cancelled/40 bg-status-cancelled-bg text-status-cancelled hover:bg-status-cancelled-bg/80"
            disabled={pending}
            onClick={() => cambiar(false)}
          >
            <Pause aria-hidden="true" />
            Suspender barbería
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed hover:bg-status-confirmed-bg/80"
            disabled={pending}
            onClick={() => cambiar(true)}
          >
            <Play aria-hidden="true" />
            Reactivar barbería
          </Button>
        )}
      </section>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
