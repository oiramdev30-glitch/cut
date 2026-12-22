"use client";

import { CalendarDays } from "lucide-react";
import { DayPicker, type Matcher } from "react-day-picker";
import { es } from "react-day-picker/locale/es";
import { useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatFechaLabel } from "@/lib/agenda";
import {
  esFechaEnRango,
  esFechaValida,
  fechaTextoAFechaUtc,
  fechaUtcATexto,
} from "@/lib/pickers";
import { cn } from "@/lib/utils";

export interface DatePickerProps {
  id?: string;
  /** Nombre del campo oculto que envía el valor en un `<form>`. */
  name?: string;
  /** Valor controlado "YYYY-MM-DD"; si se omite, el componente es no controlado. */
  value?: string;
  defaultValue?: string;
  onChange?: (valor: string) => void;
  /**
   * "Hoy" como "YYYY-MM-DD", calculado en el servidor en la zona horaria
   * de la barbería con `src/lib/time.ts`. El componente nunca usa la fecha
   * del navegador para decidir qué día es hoy.
   */
  hoy: string;
  /** Límite inferior inclusivo "YYYY-MM-DD"; fuera de rango se deshabilita. */
  desde?: string;
  /** Límite superior inclusivo "YYYY-MM-DD"; fuera de rango se deshabilita. */
  hasta?: string;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  allowClear?: boolean;
  className?: string;
  "aria-label"?: string;
}

const DAY_PICKER_CLASSNAMES = {
  root: "w-full text-foreground outline-none",
  months: "flex flex-col",
  month: "w-full space-y-3",
  month_caption:
    "relative flex h-11 items-center justify-center px-10",
  caption_label: "text-sm font-semibold capitalize",
  nav: "absolute inset-x-0 top-0 flex h-11 items-center justify-between",
  button_previous:
    "flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40",
  button_next:
    "flex size-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40",
  month_grid: "w-full border-collapse",
  weekdays: "flex",
  weekday:
    "flex-1 py-1 text-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase",
  weeks: "flex flex-col",
  week: "flex w-full",
  day: "flex-1 p-0.5 text-center",
  day_button:
    "flex size-10 mx-auto items-center justify-center rounded-full text-sm tabular-nums transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none",
  today:
    "font-bold text-brand-bright [&>button]:font-bold [&>button]:ring-2 [&>button]:ring-brand-bright/70",
  selected:
    "bg-transparent [&>button]:bg-brand [&>button]:font-semibold [&>button]:text-white hover:[&>button]:bg-brand",
  outside: "text-muted-foreground/40 [&>button]:opacity-40",
  disabled:
    "text-muted-foreground/35 [&>button]:text-muted-foreground/35 [&>button]:hover:bg-transparent",
} as const;

function useEsMovil(): boolean {
  const [esMovil, setEsMovil] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const actualizar = () => setEsMovil(media.matches);
    actualizar();
    media.addEventListener("change", actualizar);
    return () => media.removeEventListener("change", actualizar);
  }, []);

  return esMovil;
}

/**
 * Selector de fecha propio: Popover + `react-day-picker` en escritorio y
 * hoja inferior en móvil. Semana en español iniciando el lunes, día
 * seleccionado con el acento y "hoy" marcado según la zona de la barbería.
 * Trabaja solo con cadenas "YYYY-MM-DD" (mediodía UTC, sin `new Date()`
 * ambiguo del navegador).
 */
export function DatePicker({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  hoy,
  desde,
  hasta,
  placeholder = "Elige una fecha",
  disabled = false,
  readOnly = false,
  allowClear = false,
  className,
  "aria-label": ariaLabel,
}: DatePickerProps) {
  const [interno, setInterno] = useState(defaultValue);
  const [abierto, setAbierto] = useState(false);
  const esMovil = useEsMovil();

  const actual = value ?? interno;
  const seleccionada = esFechaValida(actual)
    ? fechaTextoAFechaUtc(actual)
    : undefined;
  const hoyFecha = esFechaValida(hoy)
    ? fechaTextoAFechaUtc(hoy)
    : seleccionada;

  const deshabilitados: Matcher[] = [];
  if (desde && esFechaValida(desde)) {
    deshabilitados.push({ before: fechaTextoAFechaUtc(desde) });
  }
  if (hasta && esFechaValida(hasta)) {
    deshabilitados.push({ after: fechaTextoAFechaUtc(hasta) });
  }

  function elegir(valor: string) {
    if (value === undefined) {
      setInterno(valor);
    }
    onChange?.(valor);
  }

  function elegirDia(fecha: Date | undefined) {
    if (!fecha) {
      return;
    }
    elegir(fechaUtcATexto(fecha));
    setAbierto(false);
  }

  const calendario = (
    <div className="space-y-3">
      <DayPicker
        mode="single"
        locale={es}
        weekStartsOn={1}
        timeZone="UTC"
        today={hoyFecha}
        selected={seleccionada}
        defaultMonth={seleccionada ?? hoyFecha}
        startMonth={desde && esFechaValida(desde) ? fechaTextoAFechaUtc(desde) : undefined}
        endMonth={hasta && esFechaValida(hasta) ? fechaTextoAFechaUtc(hasta) : undefined}
        disabled={deshabilitados.length > 0 ? deshabilitados : undefined}
        onSelect={elegirDia}
        showOutsideDays={false}
        fixedWeeks
        animate={false}
        classNames={DAY_PICKER_CLASSNAMES}
        aria-label="Calendario"
      />
      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        {esFechaValida(hoy) && esFechaEnRango(hoy, desde, hasta) ? (
          <button
            type="button"
            className="min-h-11 rounded-md px-3 text-sm font-medium text-brand-bright transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => elegirDia(hoyFecha)}
          >
            Hoy
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
        {allowClear && actual ? (
          <button
            type="button"
            className="min-h-11 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => {
              elegir("");
              setAbierto(false);
            }}
          >
            Limpiar
          </button>
        ) : null}
      </div>
    </div>
  );

  const trigger = (
    <button
      type="button"
      id={id}
      disabled={disabled || readOnly}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      aria-expanded={abierto}
      data-slot="date-picker-trigger"
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-2 text-left text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed md:text-sm [&_svg]:pointer-events-none [&_svg]:shrink-0",
        readOnly && "bg-muted/40 text-muted-foreground disabled:opacity-100",
        className,
      )}
    >
      <span
        className={cn(
          "min-w-0 truncate capitalize",
          !seleccionada && "text-muted-foreground",
        )}
      >
        {seleccionada ? formatFechaLabel(actual) : placeholder}
      </span>
      <CalendarDays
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
      {esMovil ? (
        <Dialog open={abierto} onOpenChange={setAbierto}>
          <span onClick={() => setAbierto(true)} className="block w-full">
            {trigger}
          </span>
          <DialogContent className="panel-theme top-auto bottom-0 left-1/2 w-full max-w-md translate-y-0 rounded-t-2xl rounded-b-none border-x border-t border-b-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DialogHeader className="sr-only">
              <DialogTitle>Elige una fecha</DialogTitle>
              <DialogDescription>
                Calendario en español, semana iniciando el lunes.
              </DialogDescription>
            </DialogHeader>
            <div className="mx-auto w-full max-w-84">{calendario}</div>
          </DialogContent>
        </Dialog>
      ) : (
        <Popover open={abierto} onOpenChange={setAbierto}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-3">
            {calendario}
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
