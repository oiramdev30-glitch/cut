"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/time-picker";
import {
  estadoBadgeVariant,
  formatFechaLabel,
  origenLabel,
} from "@/lib/agenda";
import { citaEstadoLabel } from "@/lib/cita-status";
import { formatMxn } from "@/lib/format";
import { utcToLocal } from "@/lib/time";
import { cn } from "@/lib/utils";
import { buildWhatsAppHref } from "@/lib/whatsapp";
import type { AgendaCita } from "@/server/queries/agenda";

import {
  cancelarCitaAction,
  canjearPremioAction,
  editarNotasAction,
  marcarEstadoAction,
  reprogramarCitaAction,
  type AgendaAccionState,
} from "./actions";

export interface CitaLealtadProgreso {
  sellosSinCanjear: number;
  metaCortes: number;
  listoParaCanje: boolean;
  premioTexto: string;
}

interface CitaDetalleProps {
  cita: AgendaCita;
  timezone: string;
  fechaDia: string;
  /** Hoy en la zona de la barbería ("YYYY-MM-DD"), calculado en servidor. */
  hoy: string;
  barberiaNombre: string;
  puedeEditar: boolean;
  iniciada: boolean;
  barberos: { id: string; nombre: string }[];
  /** Paso de agenda resuelto por barbero, para la rejilla de horas. */
  pasoPorBarbero?: Record<string, number>;
  /** Progreso de lealtad del cliente cuando el módulo está activo. */
  lealtad?: CitaLealtadProgreso | null;
  compacto?: boolean;
}

function Dato({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export function CitaDetalle({
  cita,
  timezone,
  fechaDia,
  hoy,
  barberiaNombre,
  puedeEditar,
  iniciada,
  barberos,
  pasoPorBarbero,
  lealtad = null,
  compacto = false,
}: CitaDetalleProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [confirmandoCancelar, setConfirmandoCancelar] = useState(false);
  const [confirmandoCanje, setConfirmandoCanje] = useState(false);
  const [mostrarNotas, setMostrarNotas] = useState(false);
  const [notas, setNotas] = useState(cita.notas ?? "");
  const [mostrarReprogramar, setMostrarReprogramar] = useState(false);

  const localInicio = utcToLocal(new Date(cita.inicio), timezone);
  const localFin = utcToLocal(new Date(cita.fin), timezone);
  const horaRango = `${localInicio.hora} – ${localFin.hora}`;
  const continua = localInicio.fecha !== fechaDia;
  const cruzaMedianoche = localFin.fecha !== localInicio.fecha;
  const servicioTexto =
    cita.servicios.map((servicio) => servicio.nombre).join(", ") || "Servicio";
  const telefono = cita.clienteTelefono;
  const whatsapp = buildWhatsAppHref(
    telefono,
    `Hola ${cita.clienteNombre ?? ""}, te escribo de ${barberiaNombre} sobre tu cita del ${formatFechaLabel(
      localInicio.fecha
    )} a las ${localInicio.hora}.`
  );

  const [reBarberoId, setReBarberoId] = useState(
    cita.barberoId ?? barberos[0]?.id ?? ""
  );
  const [reFecha, setReFecha] = useState(localInicio.fecha);
  const [reHora, setReHora] = useState(localInicio.hora);

  function limpiarMensajes() {
    setError(null);
    setMensaje(null);
  }

  function ejecutar(
    action: () => Promise<AgendaAccionState>,
    cerrar = false
  ): Promise<boolean> {
    limpiarMensajes();
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const result = await action();
        if (!result.ok) {
          const mensajeError =
            result.error ?? "No pudimos completar la acción.";
          setError(mensajeError);
          toast.error(mensajeError);
          resolve(false);
          return;
        }

        const mensaje = result.message ?? "Listo.";
        setMensaje(mensaje);
        toast.success(mensaje);
        router.refresh();

        if (cerrar) {
          setOpen(false);
        }
        resolve(true);
      });
    });
  }

  function cambiarOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      limpiarMensajes();
      setConfirmandoCancelar(false);
      setMostrarNotas(false);
      setMostrarReprogramar(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={cambiarOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            "w-full rounded-lg border p-3 text-left transition-colors hover:bg-accent/50",
            compacto ? "space-y-1" : "space-y-2"
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">
                {continua ? "Continúa · " : ""}
                {horaRango}
              </p>
              <p className="truncate text-sm">
                {cita.clienteNombre ?? "Cliente"}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {servicioTexto}
                {cita.barberoNombre ? ` · ${cita.barberoNombre}` : ""}
              </p>
            </div>
            <Badge variant={estadoBadgeVariant(cita.estado)}>
              {citaEstadoLabel(cita.estado)}
            </Badge>
          </div>
        </button>
      </DialogTrigger>

      <DialogContent className="panel-theme">
        <DialogHeader>
          <DialogTitle>{cita.clienteNombre ?? "Cita"}</DialogTitle>
          <DialogDescription>
            {formatFechaLabel(localInicio.fecha)} · {horaRango}
            {cruzaMedianoche ? " · cruza la medianoche" : ""}
          </DialogDescription>
        </DialogHeader>

        <dl className="space-y-3 text-sm">
          <Dato label="Servicio">{servicioTexto}</Dato>
          <Dato label="Barbero">{cita.barberoNombre ?? "Sin asignar"}</Dato>
          <Dato label="Teléfono">{telefono ?? "Sin teléfono"}</Dato>
          <Dato label="Estado">
            <Badge variant={estadoBadgeVariant(cita.estado)}>
              {citaEstadoLabel(cita.estado)}
            </Badge>
          </Dato>
          <Dato label="Origen">{origenLabel(cita.origen)}</Dato>
          <Dato label="Total">{formatMxn(cita.totalCentavos ?? 0)}</Dato>
          {cita.notas ? <Dato label="Notas">{cita.notas}</Dato> : null}
        </dl>

        {lealtad && cita.clienteNombre ? (
          <section
            aria-label="Tarjeta de lealtad del cliente"
            className="space-y-2 rounded-xl border border-brand/40 bg-brand-muted p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">
                Tarjeta de lealtad:{" "}
                <span className="tabular-nums">
                  {lealtad.sellosSinCanjear} de {lealtad.metaCortes}
                </span>{" "}
                sellos
              </p>
              {lealtad.listoParaCanje ? (
                <Badge variant="default">¡Premio listo!</Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              Premio: {lealtad.premioTexto}
            </p>
            {puedeEditar &&
            lealtad.listoParaCanje &&
            cita.estado === "confirmada" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 w-full border-status-confirmed/50 bg-status-confirmed-bg text-status-confirmed hover:bg-status-confirmed-bg/80"
                disabled={pending}
                onClick={() => setConfirmandoCanje(true)}
              >
                Tarjeta completa: canjear premio
              </Button>
            ) : null}
          </section>
        ) : null}

        {whatsapp ? (
          <Button asChild variant="outline">
            <a href={whatsapp} target="_blank" rel="noreferrer">
              Escribir por WhatsApp al cliente
            </a>
          </Button>
        ) : null}

        {puedeEditar ? (
          <div className="space-y-4 border-t pt-4">
            {cita.estado === "confirmada" ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending || !iniciada}
                    onClick={() =>
                      ejecutar(() => marcarEstadoAction(cita.id, "completada"))
                    }
                  >
                    Completada
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending || !iniciada}
                    onClick={() =>
                      ejecutar(() => marcarEstadoAction(cita.id, "no_asistio"))
                    }
                  >
                    No asistió
                  </Button>
                </div>
                {!iniciada ? (
                  <p className="text-xs text-muted-foreground">
                    Solo puedes marcar citas que ya iniciaron.
                  </p>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={pending}
                  onClick={() => setConfirmandoCancelar(true)}
                >
                  Cancelar cita
                </Button>
              </>
            ) : cita.estado === "completada" || cita.estado === "no_asistio" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  ejecutar(() => marcarEstadoAction(cita.id, "confirmada"))
                }
              >
                Deshacer y confirmar
              </Button>
            ) : null}

            <div className="space-y-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setMostrarNotas((valor) => !valor)}
              >
                {mostrarNotas ? "Ocultar notas" : "Editar notas"}
              </Button>
              {mostrarNotas ? (
                <div className="space-y-2">
                  <Textarea
                    value={notas}
                    onChange={(event) => setNotas(event.target.value)}
                    maxLength={500}
                    placeholder="Notas internas de la cita"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      ejecutar(() => editarNotasAction(cita.id, notas))
                    }
                  >
                    Guardar notas
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setMostrarReprogramar((valor) => !valor)}
              >
                {mostrarReprogramar ? "Ocultar reprogramación" : "Reprogramar"}
              </Button>
              {mostrarReprogramar ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`re-barbero-${cita.id}`}>Barbero</Label>
                    <Select
                      value={reBarberoId || undefined}
                      onValueChange={setReBarberoId}
                    >
                      <SelectTrigger id={`re-barbero-${cita.id}`}>
                        <SelectValue placeholder="Elige un barbero" />
                      </SelectTrigger>
                      <SelectContent>
                        {barberos.map((barbero) => (
                          <SelectItem key={barbero.id} value={barbero.id}>
                            {barbero.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`re-fecha-${cita.id}`}>Fecha</Label>
                    <DatePicker
                      id={`re-fecha-${cita.id}`}
                      value={reFecha}
                      hoy={hoy}
                      onChange={setReFecha}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`re-hora-${cita.id}`}>Hora</Label>
                    <TimePicker
                      id={`re-hora-${cita.id}`}
                      value={reHora}
                      onChange={setReHora}
                      pasoMin={pasoPorBarbero?.[reBarberoId] ?? 15}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        pending ||
                        !reBarberoId ||
                        !reFecha ||
                        !reHora
                      }
                      onClick={() =>
                        ejecutar(
                          () =>
                            reprogramarCitaAction(cita.id, {
                              barberoId: reBarberoId,
                              fecha: reFecha,
                              hora: reHora,
                            }),
                          true
                        )
                      }
                    >
                      Mover cita
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {mensaje ? (
          <p className="text-sm text-muted-foreground">{mensaje}</p>
        ) : null}

        <ConfirmDialog
          open={confirmandoCancelar}
          onOpenChange={setConfirmandoCancelar}
          variante="peligro"
          titulo="¿Cancelar esta cita?"
          texto={`Se liberará el horario de ${cita.clienteNombre ?? "este cliente"}: ${formatFechaLabel(localInicio.fecha)} a las ${horaRango}. Esta acción no se puede deshacer.`}
          textoConfirmar="Sí, cancelar"
          textoCargando="Cancelando..."
          cargando={pending}
          onConfirm={async () =>
            ejecutar(() => cancelarCitaAction(cita.id), true)
          }
        />

        {lealtad ? (
          <ConfirmDialog
            open={confirmandoCanje}
            onOpenChange={setConfirmandoCanje}
            variante="exito"
            titulo="¿Canjear el premio?"
            texto={`Premio: ${lealtad.premioTexto}. Se aplicará a esta cita de ${cita.clienteNombre ?? "tu cliente"} y se consumirán ${lealtad.metaCortes} sellos de su tarjeta.`}
            textoConfirmar="Sí, canjear premio"
            textoCargando="Canjeando..."
            cargando={pending}
            onConfirm={async () =>
              ejecutar(() => canjearPremioAction(cita.id), true)
            }
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
