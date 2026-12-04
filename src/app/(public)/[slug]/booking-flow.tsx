"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bookingErrorMessage } from "@/lib/booking-errors";
import type { DateOption } from "@/lib/booking-dates";
import type { AvailabilitySlot } from "@/lib/booking-types";
import { formatMxn } from "@/lib/format";
import { normalizeMxPhone } from "@/lib/phone";
import { utcToLocal } from "@/lib/time";
import { cn } from "@/lib/utils";

import { createBookingAction, getAvailabilityAction } from "./actions";

interface BookingBarberia {
  slug: string;
  nombre: string;
  timezone: string;
}

interface BookingServicio {
  id: string;
  nombre: string;
  duracionMin: number;
  precioCentavos: number;
}

interface BookingBarbero {
  id: string;
  nombre: string;
}

interface BookingFlowProps {
  barberia: BookingBarberia;
  servicios: BookingServicio[];
  barberos: BookingBarbero[];
  barberosPorServicio: Record<string, string[]>;
  dates: DateOption[];
}

interface FieldErrors {
  nombre?: string;
  telefono?: string;
}

function StepTitle({
  number,
  title,
  description,
}: {
  number: number;
  title: string;
  description: string;
}) {
  return (
    <CardHeader>
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {number}
        </span>
        <div className="space-y-1">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
      </div>
    </CardHeader>
  );
}

export function BookingFlow({
  barberia,
  servicios,
  barberos,
  barberosPorServicio,
  dates,
}: BookingFlowProps) {
  const router = useRouter();
  const [servicioId, setServicioId] = useState<string | null>(null);
  const [barberoId, setBarberoId] = useState<string>("any");
  const [fecha, setFecha] = useState<string>(dates[0]?.value ?? "");
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [website, setWebsite] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const requestId = useRef(0);

  const servicio = servicios.find((item) => item.id === servicioId) ?? null;
  const barbero = barberos.find((item) => item.id === barberoId) ?? null;
  const barberosDisponibles = servicio
    ? barberos.filter((item) =>
        (barberosPorServicio[servicio.id] ?? []).includes(item.id)
      )
    : barberos;
  const fechaSeleccionada =
    dates.find((item) => item.value === fecha) ?? null;
  const slotSeleccionado =
    slots.find((item) => item.start === start) ?? null;
  const horaSeleccionada = slotSeleccionado
    ? utcToLocal(new Date(slotSeleccionado.start), barberia.timezone).hora
    : null;

  async function loadSlots(
    servicioValue: string,
    barberoValue: string,
    fechaValue: string
  ) {
    if (!fechaValue) {
      return;
    }

    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;

    setSlots([]);
    setLoadingSlots(true);
    setSlotsError(null);

    try {
      const result = await getAvailabilityAction({
        slug: barberia.slug,
        date: fechaValue,
        servicioId: servicioValue,
        barberoId: barberoValue,
      });

      if (requestId.current !== currentRequest) {
        return;
      }

      if (result.ok) {
        setSlots(result.slots);
        setStart((current) =>
          result.slots.some((slot) => slot.start === current)
            ? current
            : null
        );
        return;
      }

      setSlotsError(bookingErrorMessage(result.code));
    } catch {
      if (requestId.current === currentRequest) {
        setSlotsError(
          "No pudimos cargar los horarios. Inténtalo de nuevo."
        );
      }
    } finally {
      if (requestId.current === currentRequest) {
        setLoadingSlots(false);
      }
    }
  }

  function selectServicio(id: string) {
    const elegibles = barberosPorServicio[id] ?? [];
    const nextBarbero =
      barberoId === "any" || elegibles.includes(barberoId)
        ? barberoId
        : "any";

    setServicioId(id);
    setBarberoId(nextBarbero);
    setStart(null);
    setSubmitError(null);
    void loadSlots(id, nextBarbero, fecha);
  }

  function selectBarbero(id: string) {
    setBarberoId(id);
    setStart(null);
    setSubmitError(null);
    if (servicioId) {
      void loadSlots(servicioId, id, fecha);
    }
  }

  function selectFecha(value: string) {
    setFecha(value);
    setStart(null);
    setSubmitError(null);
    if (servicioId) {
      void loadSlots(servicioId, barberoId, value);
    }
  }

  async function handleSubmit() {
    if (submitting) {
      return;
    }

    const errors: FieldErrors = {};
    const telefonoNormalizado = normalizeMxPhone(telefono);

    if (!nombre.trim()) {
      errors.nombre = "Escribe tu nombre.";
    }

    if (!telefonoNormalizado) {
      errors.telefono = "Escribe un WhatsApp válido de 10 dígitos.";
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    if (!servicioId || !start || !telefonoNormalizado) {
      setSubmitError("Elige servicio, fecha y horario para continuar.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const result = await createBookingAction({
        slug: barberia.slug,
        servicioId,
        barberoId,
        start,
        nombre: nombre.trim(),
        telefono: telefonoNormalizado,
        website,
      });

      if (result.ok) {
        router.push(result.redirectTo);
        return;
      }

      setSubmitError(bookingErrorMessage(result.code));

      if (
        result.code === "SLOT_TOMADO" ||
        result.code === "SLOT_NO_DISPONIBLE"
      ) {
        setStart(null);
        void loadSlots(servicioId, barberoId, fecha);
      }
    } catch {
      setSubmitError("Ocurrió un error. Inténtalo de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  const sinServicios = servicios.length === 0;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Reserva en línea
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {barberia.nombre}
        </h1>
        <p className="text-sm text-muted-foreground">
          Elige tu servicio, barbero y horario. Confirma al final.
        </p>
      </header>

      <Card>
        <StepTitle
          number={1}
          title="Servicio"
          description="Selecciona lo que necesitas."
        />
        <CardContent>
          {sinServicios ? (
            <p className="text-sm text-muted-foreground">
              Esta barbería aún no tiene servicios disponibles.
            </p>
          ) : (
            <div className="grid gap-3">
              {servicios.map((item) => {
                const selected = item.id === servicioId;

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectServicio(item.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-4 rounded-xl border bg-card p-4 text-left transition-colors",
                      selected
                        ? "border-primary ring-1 ring-primary"
                        : "hover:border-foreground/30"
                    )}
                  >
                    <span className="space-y-1">
                      <span className="block font-medium">{item.nombre}</span>
                      <span className="block text-sm text-muted-foreground">
                        {item.duracionMin} min
                      </span>
                    </span>
                    <span className="font-semibold">
                      {formatMxn(item.precioCentavos)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {servicio ? (
        <Card>
          <StepTitle
            number={2}
            title="Barbero"
            description="Puedes elegir a alguien en específico o dejar que te asignemos."
          />
          <CardContent>
            {barberosDisponibles.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay barberos disponibles para este servicio.
              </p>
            ) : (
              <div className="grid gap-3">
                <button
                  type="button"
                  aria-pressed={barberoId === "any"}
                  onClick={() => selectBarbero("any")}
                  className={cn(
                    "rounded-xl border bg-card p-4 text-left transition-colors",
                    barberoId === "any"
                      ? "border-primary ring-1 ring-primary"
                      : "hover:border-foreground/30"
                  )}
                >
                  <span className="block font-medium">
                    Cualquiera disponible
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    Te asignamos al primer barbero con espacio.
                  </span>
                </button>

                {barberosDisponibles.map((item) => {
                  const selected = item.id === barberoId;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectBarbero(item.id)}
                      className={cn(
                        "rounded-xl border bg-card p-4 text-left font-medium transition-colors",
                        selected
                          ? "border-primary ring-1 ring-primary"
                          : "hover:border-foreground/30"
                      )}
                    >
                      {item.nombre}
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {servicio ? (
        <Card>
          <StepTitle
            number={3}
            title="Fecha y hora"
            description="Los horarios están en la zona de la barbería."
          />
          <CardContent className="space-y-4">
            {dates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay fechas disponibles por ahora.
              </p>
            ) : (
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                {dates.map((item) => {
                  const selected = item.value === fecha;

                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectFecha(item.value)}
                      className={cn(
                        "flex min-w-16 shrink-0 flex-col items-center rounded-xl border px-3 py-2 transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-card hover:border-foreground/30"
                      )}
                    >
                      <span className="text-xs uppercase tracking-wide opacity-80">
                        {item.weekday}
                      </span>
                      <span className="text-lg font-semibold">{item.day}</span>
                      <span className="text-xs uppercase tracking-wide opacity-80">
                        {item.month}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {loadingSlots ? (
              <p className="text-sm text-muted-foreground">
                Cargando horarios...
              </p>
            ) : null}

            {!loadingSlots && slotsError ? (
              <div className="space-y-2" role="alert">
                <p className="text-sm text-destructive">{slotsError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (servicioId) {
                      void loadSlots(servicioId, barberoId, fecha);
                    }
                  }}
                >
                  Reintentar
                </Button>
              </div>
            ) : null}

            {!loadingSlots && !slotsError && slots.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay horarios disponibles este día. Prueba otra fecha.
              </p>
            ) : null}

            {!loadingSlots && !slotsError && slots.length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((slot) => {
                  const hora = utcToLocal(
                    new Date(slot.start),
                    barberia.timezone
                  ).hora;
                  const selected = slot.start === start;

                  return (
                    <button
                      key={slot.start}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setStart(slot.start);
                        setSubmitError(null);
                      }}
                      className={cn(
                        "rounded-lg border px-2 py-2 text-sm font-medium transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-card hover:border-foreground/30"
                      )}
                    >
                      {hora}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {start && servicio ? (
        <Card>
          <StepTitle
            number={4}
            title="Tus datos"
            description="Los usamos para confirmar tu cita por WhatsApp."
          />
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre</Label>
              <Input
                id="nombre"
                name="nombre"
                autoComplete="name"
                maxLength={200}
                value={nombre}
                onChange={(event) => setNombre(event.target.value)}
                aria-invalid={Boolean(fieldErrors.nombre)}
                aria-describedby={
                  fieldErrors.nombre ? "nombre-error" : undefined
                }
              />
              {fieldErrors.nombre ? (
                <p id="nombre-error" className="text-sm text-destructive">
                  {fieldErrors.nombre}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="telefono">WhatsApp</Label>
              <Input
                id="telefono"
                name="telefono"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={20}
                placeholder="10 dígitos"
                value={telefono}
                onChange={(event) => setTelefono(event.target.value)}
                aria-invalid={Boolean(fieldErrors.telefono)}
                aria-describedby={
                  fieldErrors.telefono ? "telefono-error" : undefined
                }
              />
              {fieldErrors.telefono ? (
                <p id="telefono-error" className="text-sm text-destructive">
                  {fieldErrors.telefono}
                </p>
              ) : null}
            </div>

            <div className="hidden" aria-hidden="true">
              <Label htmlFor="website">Sitio web</Label>
              <Input
                id="website"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {start && servicio && horaSeleccionada ? (
        <Card>
          <StepTitle
            number={5}
            title="Confirma tu cita"
            description="Revisa los detalles antes de reservar."
          />
          <CardContent className="space-y-4">
            <dl className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Servicio</dt>
                <dd className="text-right font-medium">{servicio.nombre}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Barbero</dt>
                <dd className="text-right font-medium">
                  {barbero?.nombre ?? "Cualquiera disponible"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Fecha</dt>
                <dd className="text-right font-medium">
                  {fechaSeleccionada?.label ?? fecha}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Hora</dt>
                <dd className="text-right font-medium">{horaSeleccionada}</dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-t pt-3">
                <dt className="text-muted-foreground">Precio</dt>
                <dd className="text-right text-base font-semibold">
                  {formatMxn(servicio.precioCentavos)}
                </dd>
              </div>
            </dl>

            {submitError ? (
              <p className="text-sm text-destructive" role="alert">
                {submitError}
              </p>
            ) : null}

            <Button
              type="button"
              className="w-full"
              size="lg"
              disabled={submitting}
              onClick={handleSubmit}
            >
              {submitting ? "Reservando..." : "Reservar"}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
