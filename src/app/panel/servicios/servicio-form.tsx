"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { centavosToPesosInput } from "@/lib/money";

import {
  actualizarServicioAction,
  crearServicioAction,
  type ServicioFormState,
} from "./actions";

interface ServicioFormProps {
  servicio?: {
    id: string;
    nombre: string;
    duracionMin: number;
    precioCentavos: number;
    orden: number;
  };
}

const initialState: ServicioFormState = {};

export function ServicioForm({ servicio }: ServicioFormProps) {
  const [state, formAction, pending] = useActionState(
    servicio ? actualizarServicioAction : crearServicioAction,
    initialState
  );
  const ultimoStateRef = useRef<ServicioFormState>(initialState);

  useEffect(() => {
    if (ultimoStateRef.current === state) {
      return;
    }
    ultimoStateRef.current = state;
    if (state.error) {
      toast.error(state.error);
    } else if (state.ok) {
      toast.success("Servicio guardado.");
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      {servicio ? (
        <input type="hidden" name="servicioId" value={servicio.id} />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor={`nombre-${servicio?.id ?? "nuevo"}`}>Nombre</Label>
        <Input
          id={`nombre-${servicio?.id ?? "nuevo"}`}
          name="nombre"
          defaultValue={servicio?.nombre}
          placeholder="Corte clásico"
          maxLength={60}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={`duracion-${servicio?.id ?? "nuevo"}`}>
            Duración (min)
          </Label>
          <Input
            id={`duracion-${servicio?.id ?? "nuevo"}`}
            name="duracionMin"
            type="number"
            inputMode="numeric"
            min={5}
            max={480}
            step={5}
            defaultValue={servicio?.duracionMin ?? 30}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`precio-${servicio?.id ?? "nuevo"}`}>
            Precio (pesos)
          </Label>
          <Input
            id={`precio-${servicio?.id ?? "nuevo"}`}
            name="precio"
            inputMode="decimal"
            placeholder="150.00"
            defaultValue={
              servicio ? centavosToPesosInput(servicio.precioCentavos) : ""
            }
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`orden-${servicio?.id ?? "nuevo"}`}>Orden</Label>
          <Input
            id={`orden-${servicio?.id ?? "nuevo"}`}
            name="orden"
            type="number"
            inputMode="numeric"
            min={0}
            max={9999}
            defaultValue={servicio?.orden ?? 0}
          />
        </div>
      </div>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.ok ? (
        <p className="text-sm text-muted-foreground">Servicio guardado.</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending
          ? "Guardando..."
          : servicio
            ? "Guardar cambios"
            : "Agregar servicio"}
      </Button>
    </form>
  );
}
