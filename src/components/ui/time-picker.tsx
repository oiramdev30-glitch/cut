"use client";

import { Clock } from "lucide-react";
import { useMemo, useState } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { generarHorasPorPaso } from "@/lib/pickers";
import { cn } from "@/lib/utils";

export interface TimePickerProps {
  id?: string;
  /** Nombre del campo oculto que envía el valor en un `<form>`. */
  name?: string;
  /** Valor controlado "HH:mm"; si se omite, el componente es no controlado. */
  value?: string;
  defaultValue?: string;
  onChange?: (valor: string) => void;
  /** Paso de agenda en minutos para la rejilla (por defecto 15). */
  pasoMin?: number;
  /** Primera hora ofrecida "HH:mm" (por defecto "00:00"). */
  desde?: string;
  /** Última hora ofrecida, inclusiva "HH:mm" (por defecto "23:59"). */
  hasta?: string;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  "aria-label"?: string;
}

/**
 * Selector de hora propio: Popover con rejilla de horas alineadas al paso
 * de agenda. Trabaja solo con cadenas "HH:mm"; nunca construye fechas.
 * Objetivos táctiles de 44 px y hora seleccionada resaltada con el acento.
 */
export function TimePicker({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  pasoMin = 15,
  desde,
  hasta,
  placeholder = "Elige una hora",
  disabled = false,
  readOnly = false,
  className,
  "aria-label": ariaLabel,
}: TimePickerProps) {
  const [interno, setInterno] = useState(defaultValue);
  const [abierto, setAbierto] = useState(false);

  const actual = value ?? interno;
  const horas = useMemo(
    () => generarHorasPorPaso(pasoMin, { desde, hasta }),
    [pasoMin, desde, hasta],
  );

  function elegir(valor: string) {
    if (value === undefined) {
      setInterno(valor);
    }
    onChange?.(valor);
    setAbierto(false);
  }

  const trigger = (
    <button
      type="button"
      id={id}
      disabled={disabled || readOnly}
      aria-label={ariaLabel}
      aria-haspopup="listbox"
      aria-expanded={abierto}
      data-slot="time-picker-trigger"
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-2 text-left text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed md:text-sm [&_svg]:pointer-events-none [&_svg]:shrink-0",
        readOnly && "bg-muted/40 text-muted-foreground disabled:opacity-100",
        className,
      )}
    >
      <span className={cn("min-w-0 truncate tabular-nums", !actual && "text-muted-foreground")}>
        {actual || placeholder}
      </span>
      <Clock
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </button>
  );

  if (disabled || readOnly) {
    return (
      <>
        {name ? <input type="hidden" name={name} value={actual} /> : null}
        {trigger}
      </>
    );
  }

  return (
    <>
      {name ? <input type="hidden" name={name} value={actual} /> : null}
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-2">
          <div
            role="listbox"
            aria-label={ariaLabel ?? "Horas disponibles"}
            className="grid max-h-64 grid-cols-3 gap-1 overflow-y-auto pr-1"
          >
            {horas.length === 0 ? (
              <p className="col-span-3 px-2 py-3 text-sm text-muted-foreground">
                Sin horas para este paso.
              </p>
            ) : (
              horas.map((hora) => {
                const activa = hora === actual;
                return (
                  <button
                    key={hora}
                    type="button"
                    role="option"
                    aria-selected={activa}
                    onClick={() => elegir(hora)}
                    className={cn(
                      "min-h-11 rounded-md px-2 text-sm tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      activa
                        ? "bg-brand font-semibold text-white"
                        : "text-foreground hover:bg-accent",
                    )}
                  >
                    {hora}
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
