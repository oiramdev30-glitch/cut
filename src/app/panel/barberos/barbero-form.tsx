"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  actualizarBarberoAction,
  crearBarberoAction,
  type BarberoFormState,
} from "./actions";

interface BarberoFormProps {
  barbero?: {
    id: string;
    nombre: string;
    orden: number;
  };
}

const initialState: BarberoFormState = {};

export function BarberoForm({ barbero }: BarberoFormProps) {
  const [state, formAction, pending] = useActionState(
    barbero ? actualizarBarberoAction : crearBarberoAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      {barbero ? (
        <input type="hidden" name="barberoId" value={barbero.id} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-2">
          <Label htmlFor={`barbero-nombre-${barbero?.id ?? "nuevo"}`}>
            Nombre
          </Label>
          <Input
            id={`barbero-nombre-${barbero?.id ?? "nuevo"}`}
            name="nombre"
            defaultValue={barbero?.nombre}
            placeholder="Carlos"
            maxLength={60}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`barbero-orden-${barbero?.id ?? "nuevo"}`}>
            Orden
          </Label>
          <Input
            id={`barbero-orden-${barbero?.id ?? "nuevo"}`}
            name="orden"
            type="number"
            inputMode="numeric"
            min={0}
            max={9999}
            className="sm:w-28"
            defaultValue={barbero?.orden ?? 0}
          />
        </div>
      </div>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.ok ? (
        <p className="text-sm text-muted-foreground">Barbero guardado.</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending
          ? "Guardando..."
          : barbero
            ? "Guardar cambios"
            : "Agregar barbero"}
      </Button>
    </form>
  );
}
