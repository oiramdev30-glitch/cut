"use client";

import { CalendarDays, X } from "lucide-react";
import { DayPicker, type Matcher } from "react-day-picker";
import { es } from "react-day-picker/locale/es";
import { useEffect, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverClose,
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
  // Encabezado en una sola fila centrada con navLayout="around": anterior,
  // "Mes Año" y siguiente en una fila (gap-2), y una cuarta columna de
  // reserva a la derecha donde vive el botón X sin solaparse con nada.
  month:
    "grid w-full grid-cols-[2.25rem_1fr_2.25rem_2.75rem] items-center gap-x-2 gap-y-3",
  month_caption: "contents",
  caption_label:
    "col-start-2 row-start-1 justify-self-center text-sm font-semibold whitespace-nowrap capitalize",
  button_previous:
    "col-start-1 row-start-1 flex size-9 items-center justify-center justify-self-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4",
  button_next:
    "col-start-3 row-start-1 flex size-9 items-center justify-center justify-self-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4",
  month_grid: "col-span-full row-start-2 w-full border-collapse",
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
  const calendarioRef = useRef<HTMLDivElement>(null);

  /**
   * Foco inicial al abrir: el día seleccionado (o hoy), no la primera
   * flecha. El anillo solo aparece con `focus-visible` (teclado), nunca al
   * abrir con toque o clic.
   */
  function enfocarDiaInicial(event: { preventDefault: () => void }) {
    event.preventDefault();
    const boton = calendarioRef.current?.querySelector<HTMLElement>(
      'td[data-selected="true"] button, td[data-today="true"] button, td[data-day] button:not([disabled])',
    );
    boton?.focus({ preventScroll: true });
  }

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
    <div ref={calendarioRef} className="space-y-3">
      <DayPicker
        mode="single"
        navLayout="around"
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
      <div className="flex items-center justify-between gap-2 border-t border-border pt-3 pb-[env(safe-area-inset-bottom)]">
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
          <DialogContent
            onOpenAutoFocus={enfocarDiaInicial}
            className="panel-theme top-auto bottom-0 left-1/2 w-full max-w-md translate-y-0 rounded-t-2xl rounded-b-none border-x border-t border-b-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] [&>button]:top-3 [&>button]:right-3 [&>button]:flex [&>button]:size-9 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:opacity-100 [&>button]:transition-colors [&>button]:hover:bg-accent [&>button]:hover:opacity-100 [&>button]:focus-visible:ring-2 [&>button]:focus-visible:ring-ring [&>button]:focus-visible:outline-none"
          >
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
          <PopoverContent
            align="start"
            onOpenAutoFocus={enfocarDiaInicial}
            className="relative w-auto p-3"
          >
            <PopoverClose asChild>
              <button
                type="button"
                aria-label="Cerrar calendario"
                className="absolute top-2 right-2 z-10 flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </PopoverClose>
            {calendario}
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
