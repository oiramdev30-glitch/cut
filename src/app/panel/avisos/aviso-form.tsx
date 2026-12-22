"use client";

import { useEffect, useId, useRef, useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import {
  actualizarAvisoAction,
  crearAvisoAction,
  type AvisoFormState,
} from "./actions";

export interface AvisoEditable {
  id: string;
  texto: string;
  tipo: "info" | "importante";
  inicioFecha: string | null;
  finFecha: string | null;
}

interface AvisoFormProps {
  aviso?: AvisoEditable;
  onCancel?: () => void;
}

const initialState: AvisoFormState = {};

export function AvisoForm({ aviso, onCancel }: AvisoFormProps) {
  const [state, formAction, pending] = useActionState(
    aviso ? actualizarAvisoAction : crearAvisoAction,
    initialState
  );
  const idBase = useId();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && !aviso) {
      formRef.current?.reset();
    }
  }, [state, aviso]);

  const idTexto = `${idBase}-texto`;
  const idTipo = `${idBase}-tipo`;
  const idInicio = `${idBase}-inicio`;
  const idFin = `${idBase}-fin`;

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {aviso ? (
        <input type="hidden" name="avisoId" value={aviso.id} />
      ) : null}

      <div className="space-y-2">
        <Label htmlFor={idTexto}>Texto del aviso</Label>
        <Textarea
          id={idTexto}
          name="texto"
          defaultValue={aviso?.texto}
          maxLength={200}
          rows={3}
          required
          placeholder="Ej. Cerramos el lunes festivo. ¡Te esperamos el martes!"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={idTipo}>Tipo</Label>
          <Select
            id={idTipo}
            name="tipo"
            defaultValue={aviso?.tipo ?? "info"}
          >
            <option value="info">Informativo</option>
            <option value="importante">Importante</option>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor={idInicio}>Inicio (opcional)</Label>
          <Input
            id={idInicio}
            name="inicioFecha"
            type="date"
            defaultValue={aviso?.inicioFecha ?? ""}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={idFin}>Fin (opcional)</Label>
          <Input
            id={idFin}
            name="finFecha"
            type="date"
            defaultValue={aviso?.finFecha ?? ""}
          />
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Las fechas se interpretan en la zona horaria de tu barbería. Si dejas
        ambas vacías, el aviso se mostrará mientras esté activo.
      </p>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p className="text-sm text-muted-foreground">
          {aviso ? "Aviso actualizado." : "Aviso creado."}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending
            ? "Guardando..."
            : aviso
              ? "Guardar cambios"
              : "Crear aviso"}
        </Button>
        {onCancel ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={pending}
          >
            Cancelar
          </Button>
        ) : null}
      </div>
    </form>
  );
}
