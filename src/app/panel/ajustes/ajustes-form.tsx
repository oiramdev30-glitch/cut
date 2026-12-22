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
  actualizarAjustesAction,
  type AjustesFormState,
} from "./actions";

interface AjustesFormProps {
  barberia: {
    slug: string;
    timezone: string;
    nombre: string;
    telefonoWhatsapp: string | null;
    direccion: string | null;
    pasoAgendaMin: number;
    antelacionMinMin: number;
    anticipacionMaxDias: number;
    bufferMin: number;
    horasLimiteCancelacion: number;
  };
}

const initialState: AjustesFormState = {};

export function AjustesForm({ barberia }: AjustesFormProps) {
  const [state, formAction, pending] = useActionState(
    actualizarAjustesAction,
    initialState
  );
  const [paso, setPaso] = useState(String(barberia.pasoAgendaMin));
  const ultimoStateRef = useRef<AjustesFormState>(initialState);

  useEffect(() => {
    if (ultimoStateRef.current === state) {
      return;
    }
    ultimoStateRef.current = state;
    if (state.error) {
      toast.error(state.error);
    } else if (state.ok) {
      toast.success("Ajustes guardados.");
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="ajustes-nombre">Nombre de la barbería</Label>
        <Input
          id="ajustes-nombre"
          name="nombre"
          defaultValue={barberia.nombre}
          maxLength={120}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ajustes-telefono">WhatsApp</Label>
        <Input
          id="ajustes-telefono"
          name="telefono"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={barberia.telefonoWhatsapp ?? ""}
          placeholder="33 1234 5678"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ajustes-direccion">Dirección (opcional)</Label>
        <Input
          id="ajustes-direccion"
          name="direccion"
          autoComplete="street-address"
          defaultValue={barberia.direccion ?? ""}
          maxLength={200}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ajustes-paso">Paso de agenda</Label>
          <Select name="pasoAgendaMin" value={paso} onValueChange={setPaso}>
            <SelectTrigger id="ajustes-paso">
              <SelectValue placeholder="Elige el paso" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="15">15 minutos</SelectItem>
              <SelectItem value="30">30 minutos</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ajustes-antelacion">
            Antelación mínima (min)
          </Label>
          <Input
            id="ajustes-antelacion"
            name="antelacionMinMin"
            type="number"
            inputMode="numeric"
            min={0}
            max={1440}
            defaultValue={barberia.antelacionMinMin}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ajustes-anticipacion">
            Anticipación máxima (días)
          </Label>
          <Input
            id="ajustes-anticipacion"
            name="anticipacionMaxDias"
            type="number"
            inputMode="numeric"
            min={1}
            max={90}
            defaultValue={barberia.anticipacionMaxDias}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ajustes-buffer">Buffer entre citas (min)</Label>
          <Input
            id="ajustes-buffer"
            name="bufferMin"
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            defaultValue={barberia.bufferMin}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ajustes-cancelacion">
            Límite de cancelación (horas)
          </Label>
          <Input
            id="ajustes-cancelacion"
            name="horasLimiteCancelacion"
            type="number"
            inputMode="numeric"
            min={0}
            max={72}
            defaultValue={barberia.horasLimiteCancelacion}
            required
          />
        </div>

        <div className="space-y-2">
          <Label>Enlace público</Label>
          <p className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">
            /{barberia.slug}
          </p>
        </div>
      </div>

      <div className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
        <p>
          El enlace público y la zona horaria ({barberia.timezone}) no se
          editan desde aquí.
        </p>
        <p>
          Cambiar el paso de agenda o el buffer solo afecta a las reservas
          nuevas.
        </p>
      </div>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.ok ? (
        <p className="text-sm text-muted-foreground">Ajustes guardados.</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Guardando..." : "Guardar ajustes"}
      </Button>
    </form>
  );
}
