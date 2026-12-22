"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { centavosToPesosInput } from "@/lib/money";

import {
  asignarServiciosAction,
  type BarberoFormState,
} from "./actions";

export interface ServicioAsignable {
  id: string;
  nombre: string;
  duracionMin: number;
  precioCentavos: number;
}

interface AsignacionFormProps {
  barberoId: string;
  servicios: ServicioAsignable[];
  asignaciones: Record<
    string,
    {
      duracionMinOverride: number | null;
      precioCentavosOverride: number | null;
    }
  >;
}

const initialState: BarberoFormState = {};

export function AsignacionForm({
  barberoId,
  servicios,
  asignaciones,
}: AsignacionFormProps) {
  const [state, formAction, pending] = useActionState(
    asignarServiciosAction,
    initialState
  );
  const ultimoStateRef = useRef<BarberoFormState>(initialState);

  useEffect(() => {
    if (ultimoStateRef.current === state) {
      return;
    }
    ultimoStateRef.current = state;
    if (state.error) {
      toast.error(state.error);
    } else if (state.ok) {
      toast.success("Asignaciones guardadas.");
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="barberoId" value={barberoId} />

      {servicios.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Primero agrega servicios en la sección Servicios.
        </p>
      ) : null}

      {servicios.map((servicio) => {
        const asignacion = asignaciones[servicio.id];
        const prefijo = `${barberoId}-${servicio.id}`;

        return (
          <div
            key={servicio.id}
            className="rounded-md border p-3"
          >
            <label className="flex items-start gap-2 text-sm font-medium">
              <input
                type="checkbox"
                name="servicio"
                value={servicio.id}
                defaultChecked={Boolean(asignacion)}
                className="mt-0.5 size-4"
              />
              <span>
                {servicio.nombre}
                <span className="block text-xs font-normal text-muted-foreground">
                  Base: {servicio.duracionMin} min ·{" "}
                  {centavosToPesosInput(servicio.precioCentavos)} pesos
                </span>
              </span>
            </label>

            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor={`duracion-${prefijo}`}
                  className="text-xs text-muted-foreground"
                >
                  Duración personalizada (min)
                </label>
                <Input
                  id={`duracion-${prefijo}`}
                  name={`duracion-${servicio.id}`}
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={480}
                  step={5}
                  placeholder={String(servicio.duracionMin)}
                  defaultValue={asignacion?.duracionMinOverride ?? ""}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor={`precio-${prefijo}`}
                  className="text-xs text-muted-foreground"
                >
                  Precio personalizado (pesos)
                </label>
                <Input
                  id={`precio-${prefijo}`}
                  name={`precio-${servicio.id}`}
                  inputMode="decimal"
                  placeholder={centavosToPesosInput(servicio.precioCentavos)}
                  defaultValue={
                    asignacion?.precioCentavosOverride != null
                      ? centavosToPesosInput(
                          asignacion.precioCentavosOverride
                        )
                      : ""
                  }
                />
              </div>
            </div>
          </div>
        );
      })}

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.ok ? (
        <p className="text-sm text-muted-foreground">
          Asignaciones guardadas.
        </p>
      ) : null}

      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Guardando..." : "Guardar asignaciones"}
      </Button>
    </form>
  );
}
