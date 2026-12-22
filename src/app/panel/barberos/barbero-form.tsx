"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
    bufferMin: number | null;
    pasoAgendaMin: number | null;
  };
}

const initialState: BarberoFormState = {};

export function BarberoForm({ barbero }: BarberoFormProps) {
  const [state, formAction, pending] = useActionState(
    barbero ? actualizarBarberoAction : crearBarberoAction,
    initialState
  );
  const [usaBufferBarberia, setUsaBufferBarberia] = useState(
    barbero ? barbero.bufferMin === null : true
  );
  const [usaPasoBarberia, setUsaPasoBarberia] = useState(
    barbero ? barbero.pasoAgendaMin === null : true
  );
  const [paso, setPaso] = useState(String(barbero?.pasoAgendaMin ?? 15));
  const ultimoStateRef = useRef<BarberoFormState>(initialState);

  useEffect(() => {
    if (ultimoStateRef.current === state) {
      return;
    }
    ultimoStateRef.current = state;
    if (state.error) {
      toast.error(state.error);
    } else if (state.ok) {
      toast.success("Barbero guardado.");
      if (state.horariosDesalineados && state.horariosDesalineados > 0) {
        toast.warning(
          `Hay ${state.horariosDesalineados} horario(s) que ya no están alineados al paso de agenda.`,
        );
      }
    }
  }, [state]);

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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              id={`barbero-usa-buffer-${barbero?.id ?? "nuevo"}`}
              type="checkbox"
              checked={usaBufferBarberia}
              onChange={(event) =>
                setUsaBufferBarberia(event.target.checked)
              }
              className="size-4 rounded border"
            />
            <Label htmlFor={`barbero-usa-buffer-${barbero?.id ?? "nuevo"}`}>
              Usar el de la barbería
            </Label>
          </div>
          <Label htmlFor={`barbero-buffer-${barbero?.id ?? "nuevo"}`}>
            Descanso entre cortes (min)
          </Label>
          <Input
            id={`barbero-buffer-${barbero?.id ?? "nuevo"}`}
            name="bufferMin"
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            placeholder="0"
            disabled={usaBufferBarberia}
            defaultValue={barbero?.bufferMin ?? ""}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              id={`barbero-usa-paso-${barbero?.id ?? "nuevo"}`}
              type="checkbox"
              checked={usaPasoBarberia}
              onChange={(event) => setUsaPasoBarberia(event.target.checked)}
              className="size-4 rounded border"
            />
            <Label htmlFor={`barbero-usa-paso-${barbero?.id ?? "nuevo"}`}>
              Usar el de la barbería
            </Label>
          </div>
          <Label htmlFor={`barbero-paso-${barbero?.id ?? "nuevo"}`}>
            Paso de agenda (min)
          </Label>
          <Select
            name="pasoAgendaMin"
            value={paso}
            onValueChange={setPaso}
            disabled={usaPasoBarberia}
          >
            <SelectTrigger id={`barbero-paso-${barbero?.id ?? "nuevo"}`}>
              <SelectValue placeholder="Elige el paso" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="15">15 min</SelectItem>
              <SelectItem value="30">30 min</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.ok ? (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Barbero guardado.</p>
          {state.horariosDesalineados &&
          state.horariosDesalineados > 0 ? (
            <p className="text-sm text-amber-600" role="status">
              Hay {state.horariosDesalineados} horario(s) que ya no están
              alineados al paso de agenda del barbero. No se borraron; ajústalos
              en Horarios cuando quieras.
            </p>
          ) : null}
        </div>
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
