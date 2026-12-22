"use client";

import { AlertTriangle, Copy, KeyRound, Pause, Play } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  /** Hoy en la zona horaria de esta barbería ("YYYY-MM-DD"), de servidor. */
  hoy: string;
}

export function AdminAccionesDetalle({
  barberia,
  hoy,
}: AdminAccionesDetalleProps) {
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
  const [confirmarCambio, setConfirmarCambio] = useState(false);

  function guardarPlan() {
    setError(null);
    startTransition(async () => {
      const result = await cambiarPlanAction(barberia.id, plan);
      if (!result.ok) {
        const mensajeError = result.error ?? "No pudimos cambiar el plan.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }
      toast.success("Plan guardado.");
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
        const mensajeError = result.error ?? "No pudimos registrar el pago.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }
      toast.success("Pago registrado.");
    });
  }

  function generar() {
    setError(null);
    setCopiado(false);
    setPath(null);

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

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-base font-semibold">Plan y pago</h2>

        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-40 flex-1 space-y-1 text-xs text-muted-foreground">
            Plan
            <Select
              value={plan}
              onValueChange={(valor) =>
                setPlan(valor as AdminBarberiaDetalle["plan"])
              }
            >
              <SelectTrigger aria-label="Plan" className="bg-secondary">
                <SelectValue placeholder="Elige el plan" />
              </SelectTrigger>
              <SelectContent>
                {PLANES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
            <Select
              value={pagoEstado}
              onValueChange={(valor) =>
                setPagoEstado(valor as AdminBarberiaDetalle["pagoEstado"])
              }
            >
              <SelectTrigger aria-label="Estado de pago" className="bg-secondary">
                <SelectValue placeholder="Elige el estado" />
              </SelectTrigger>
              <SelectContent>
                {PAGOS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
            <DatePicker
              aria-label="Vence el"
              value={vence}
              hoy={hoy}
              onChange={setVence}
              placeholder="Sin vencimiento"
              allowClear
              className="bg-secondary"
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
            onClick={() => setConfirmarCambio(true)}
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
            onClick={() => setConfirmarCambio(true)}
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

      <ConfirmDialog
        open={confirmarCambio}
        onOpenChange={setConfirmarCambio}
        variante={barberia.activa ? "peligro" : "exito"}
        titulo={
          barberia.activa
            ? "¿Suspender esta barbería?"
            : "¿Reactivar esta barbería?"
        }
        texto={
          barberia.activa
            ? "Dejará de aceptar reservas. Sus datos y su página se conservan."
            : "Volverá a recibir reservas en línea."
        }
        textoConfirmar={barberia.activa ? "Sí, suspender" : "Sí, reactivar"}
        textoCargando="Guardando..."
        cargando={pending}
        onConfirm={async () => cambiar(!barberia.activa)}
      />
    </div>
  );
}
