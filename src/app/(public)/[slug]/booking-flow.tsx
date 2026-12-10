"use client";

import {
  CalendarOff,
  Check,
  Loader2,
  RefreshCw,
  Scissors,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Skeleton } from "@/app/_components/skeleton";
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

const STEP_LABELS = [
  "1. Servicio",
  "2. Barbero",
  "3. Fecha y hora",
  "4. Tus datos",
] as const;

function StepTitle({
  number,
  title,
}: {
  number: number;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-muted text-[11px] font-medium tabular-nums text-brand-bright">
        {number}
      </span>
      <h2 className="text-base font-semibold">{title}</h2>
    </div>
  );
}

function availabilityKey(
  servicioId: string,
  barberoId: string,
  fecha: string
): string {
  return `${servicioId}|${barberoId}|${fecha}`;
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
  const prefetched = useRef(new Map<string, AvailabilitySlot[]>());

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

  const currentStep = start ? 4 : servicioId ? 3 : 1;
  const resumenMeta =
    [horaSeleccionada, servicio ? formatMxn(servicio.precioCentavos) : null]
      .filter(Boolean)
      .join(" · ") || "Elige fecha y hora";

  function prefetchNextDay(
    servicioValue: string,
    barberoValue: string,
    fechaValue: string
  ) {
    const index = dates.findIndex((item) => item.value === fechaValue);
    const nextDate = dates[index + 1];

    if (!nextDate) {
      return;
    }

    const key = availabilityKey(servicioValue, barberoValue, nextDate.value);
    if (prefetched.current.has(key)) {
      return;
    }

    void loadSlots(servicioValue, barberoValue, nextDate.value, {
      background: true,
    });
  }

  async function loadSlots(
    servicioValue: string,
    barberoValue: string,
    fechaValue: string,
    options: { background?: boolean; force?: boolean } = {}
  ) {
    if (!fechaValue) {
      return;
    }

    const key = availabilityKey(servicioValue, barberoValue, fechaValue);

    if (!options.force) {
      const cached = prefetched.current.get(key);
      if (cached) {
        prefetched.current.delete(key);

        if (options.background) {
          return;
        }

        setSlots(cached);
        setLoadingSlots(false);
        setSlotsError(null);
        setStart((current) =>
          cached.some((slot) => slot.start === current) ? current : null
        );
        prefetchNextDay(servicioValue, barberoValue, fechaValue);
        return;
      }
    }

    if (options.background) {
      try {
        const result = await getAvailabilityAction({
          slug: barberia.slug,
          date: fechaValue,
          servicioId: servicioValue,
          barberoId: barberoValue,
        });

        if (result.ok) {
          prefetched.current.set(key, result.slots);
        }
      } catch {
        return;
      }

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
        prefetchNextDay(servicioValue, barberoValue, fechaValue);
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
        void loadSlots(servicioId, barberoId, fecha, { force: true });
      }
    } catch {
      setSubmitError("Ocurrió un error. Inténtalo de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  const sinServicios = servicios.length === 0;

  return (
    <>
      <div
        aria-label="Progreso de reserva"
        className="flex flex-col gap-2 border-b border-border bg-secondary/60 px-4 py-3"
      >
        <div className="grid grid-cols-4 gap-1" aria-hidden="true">
          {STEP_LABELS.map((label, index) => (
            <div
              key={label}
              className={cn(
                "h-1.5 rounded-full",
                index < currentStep ? "bg-brand" : "bg-border"
              )}
            />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1 text-center">
          {STEP_LABELS.map((label, index) => (
            <span
              key={label}
              className={cn(
                "text-[11px] font-medium",
                index < currentStep ? "text-brand-bright" : "text-muted-foreground"
              )}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <main className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-36">
        <section aria-label="Paso 1: Elige tu servicio" className="flex flex-col gap-3">
          <StepTitle number={1} title="Elige un servicio" />

          {sinServicios ? (
            <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
              Esta barbería aún no tiene servicios disponibles.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {servicios.map((item) => {
                const selected = item.id === servicioId;

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectServicio(item.id)}
                    className={cn(
                      "flex min-h-[68px] w-full items-center justify-between gap-3 rounded-lg border p-4 text-left transition-colors",
                      selected
                        ? "border-brand bg-brand-muted"
                        : "border-border bg-card hover:bg-secondary"
                    )}
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-base font-semibold">
                        {item.nombre}
                      </span>
                      <span
                        className={cn(
                          "text-[13px] tabular-nums",
                          selected ? "text-brand-bright" : "text-muted-foreground"
                        )}
                      >
                        {item.duracionMin} min
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-semibold tabular-nums",
                        selected ? "text-brand-bright" : "text-foreground"
                      )}
                    >
                      {formatMxn(item.precioCentavos)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {servicio ? (
          <section aria-label="Paso 2: Elige tu barbero" className="flex flex-col gap-3">
            <StepTitle number={2} title="Elige un barbero" />

            {barberosDisponibles.length === 0 ? (
              <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
                No hay barberos disponibles para este servicio.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={barberoId === "any"}
                  onClick={() => selectBarbero("any")}
                  className={cn(
                    "col-span-2 flex min-h-14 items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors",
                    barberoId === "any"
                      ? "border-brand bg-brand-muted"
                      : "border-border bg-card hover:bg-secondary"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-primary-foreground">
                      <Sparkles className="size-5" aria-hidden="true" />
                    </span>
                    <span className="flex flex-col">
                      <span className="text-base font-semibold">
                        Cualquiera disponible
                      </span>
                      <span className="text-[13px] text-brand-bright">
                        Te asignamos el primer horario libre
                      </span>
                    </span>
                  </span>
                  {barberoId === "any" ? (
                    <Check className="size-5 shrink-0 text-brand-bright" aria-hidden="true" />
                  ) : null}
                </button>

                {barberosDisponibles.map((item) => {
                  const selected = item.id === barberoId;
                  const initials = item.nombre
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? "")
                    .join("");

                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectBarbero(item.id)}
                      className={cn(
                        "flex min-h-14 items-center gap-2 rounded-lg border p-3 text-left transition-colors",
                        selected
                          ? "border-brand bg-brand-muted"
                          : "border-border bg-card hover:bg-secondary"
                      )}
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-sm font-semibold text-brand-bright">
                        {initials || "?"}
                      </span>
                      <span className="min-w-0 truncate text-sm font-medium">
                        {item.nombre}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {servicio ? (
          <section aria-label="Paso 3: Fecha y hora" className="flex flex-col gap-3">
            <StepTitle number={3} title="Fecha y hora" />

            {dates.length === 0 ? (
              <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
                No hay fechas disponibles por ahora.
              </div>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {dates.map((item) => {
                  const selected = item.value === fecha;

                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectFecha(item.value)}
                      className={cn(
                        "flex min-h-[72px] min-w-[68px] shrink-0 flex-col items-center justify-center rounded-lg border px-2 py-2 transition-colors",
                        selected
                          ? "border-brand bg-brand text-primary-foreground"
                          : "border-border bg-card text-foreground hover:bg-secondary"
                      )}
                    >
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          selected ? "" : "text-muted-foreground"
                        )}
                      >
                        {item.weekday}
                      </span>
                      <span className="text-xl font-semibold tabular-nums">
                        {item.day}
                      </span>
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          selected ? "" : "text-muted-foreground"
                        )}
                      >
                        {item.month}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {loadingSlots ? (
              <div
                className="grid grid-cols-3 gap-2"
                aria-label="Cargando horarios disponibles"
              >
                {Array.from({ length: 9 }, (_, index) => (
                  <Skeleton key={index} className="h-11 rounded-md" />
                ))}
              </div>
            ) : null}

            {!loadingSlots && slotsError ? (
              <div
                className="flex flex-col items-start gap-2 rounded-lg border border-destructive/40 bg-card p-4"
                role="alert"
              >
                <p className="text-sm text-destructive">{slotsError}</p>
                <button
                  type="button"
                  onClick={() => {
                    if (servicioId) {
                      void loadSlots(servicioId, barberoId, fecha, {
                        force: true,
                      });
                    }
                  }}
                  className="inline-flex min-h-9 items-center gap-2 rounded-md border border-border bg-secondary px-3 text-sm font-medium"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Reintentar
                </button>
              </div>
            ) : null}

            {!loadingSlots && !slotsError && slots.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card p-6 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-secondary">
                  <CalendarOff
                    className="size-6 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
                <p className="text-base font-semibold">No hay horarios este día</p>
                <p className="text-[13px] text-muted-foreground">
                  Elige otro día en el calendario para ver espacios libres.
                </p>
              </div>
            ) : null}

            {!loadingSlots && !slotsError && slots.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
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
                        "min-h-11 rounded-md border text-sm font-semibold tabular-nums transition-colors",
                        selected
                          ? "border-brand bg-brand text-primary-foreground"
                          : "border-border bg-card hover:bg-secondary"
                      )}
                    >
                      {hora}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </section>
        ) : null}

        {start && servicio ? (
          <section aria-label="Paso 4: Tus datos" className="flex flex-col gap-3">
            <StepTitle number={4} title="Tus datos" />

            <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
              <div className="flex flex-col gap-2 rounded-md bg-secondary p-3 text-sm">
                <div className="flex items-center gap-2 font-semibold">
                  <Scissors className="size-4 text-brand-bright" aria-hidden="true" />
                  <span>{servicio.nombre}</span>
                  <span className="ml-auto tabular-nums text-brand-bright">
                    {formatMxn(servicio.precioCentavos)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 text-muted-foreground">
                  <span>{barbero?.nombre ?? "Cualquiera disponible"}</span>
                  <span className="text-right tabular-nums text-foreground">
                    {fechaSeleccionada?.label ?? fecha}
                    {horaSeleccionada ? ` · ${horaSeleccionada}` : ""}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="nombre">Tu nombre</Label>
                <Input
                  id="nombre"
                  name="nombre"
                  autoComplete="name"
                  maxLength={200}
                  placeholder="Ej. Mateo Hernández"
                  className="min-h-11 bg-secondary"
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

              <div className="flex flex-col gap-1">
                <Label htmlFor="telefono">Tu WhatsApp</Label>
                <Input
                  id="telefono"
                  name="telefono"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={20}
                  placeholder="55 0000 0000"
                  className="min-h-11 bg-secondary tabular-nums"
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

              {submitError ? (
                <p className="text-sm text-destructive" role="alert">
                  {submitError}
                </p>
              ) : null}
            </div>
          </section>
        ) : null}
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-secondary/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-base font-semibold">
              {servicio?.nombre ?? "Elige un servicio"}
            </span>
            <span className="text-[13px] tabular-nums text-brand-bright">
              {resumenMeta}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !servicioId || !start}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-brand px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand/90 disabled:pointer-events-none disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            {submitting ? "Reservando..." : "Reservar"}
          </button>
        </div>
      </footer>
    </>
  );
}
