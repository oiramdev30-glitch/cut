"use client";

import { useEffect, useId, useRef, useActionState, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  /** Hoy en la zona de la barbería ("YYYY-MM-DD"), calculado en servidor. */
  hoy: string;
  onCancel?: () => void;
}

const initialState: AvisoFormState = {};

export function AvisoForm({ aviso, hoy, onCancel }: AvisoFormProps) {
  const [state, formAction, pending] = useActionState(
    aviso ? actualizarAvisoAction : crearAvisoAction,
    initialState
  );
  const idBase = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [tipo, setTipo] = useState<"info" | "importante">(
    aviso?.tipo ?? "info",
  );
  const [inicioFecha, setInicioFecha] = useState(aviso?.inicioFecha ?? "");
  const [finFecha, setFinFecha] = useState(aviso?.finFecha ?? "");
  const ultimoStateRef = useRef<AvisoFormState>(initialState);

  useEffect(() => {
    if (state.ok && !aviso) {
      formRef.current?.reset();
    }
  }, [state, aviso]);

  // Al crear un aviso, los controles propios vuelven a su valor inicial.
  // Se ajusta durante el render (patrón de React), no en un efecto.
  const [estadoPrevio, setEstadoPrevio] = useState<AvisoFormState>(initialState);
  if (estadoPrevio !== state) {
    setEstadoPrevio(state);
    if (state.ok && !aviso) {
      setTipo("info");
      setInicioFecha("");
      setFinFecha("");
    }
  }

  useEffect(() => {
    if (ultimoStateRef.current === state) {
      return;
    }
    ultimoStateRef.current = state;
    if (state.error) {
      toast.error(state.error);
    } else if (state.ok) {
      toast.success(aviso ? "Aviso actualizado." : "Aviso creado.");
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
            name="tipo"
            value={tipo}
            onValueChange={(valor) => setTipo(valor as "info" | "importante")}
          >
            <SelectTrigger id={idTipo}>
              <SelectValue placeholder="Elige el tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="info">Informativo</SelectItem>
              <SelectItem value="importante">Importante</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor={idInicio}>Inicio (opcional)</Label>
          <DatePicker
            id={idInicio}
            name="inicioFecha"
            value={inicioFecha}
            hoy={hoy}
            onChange={setInicioFecha}
            placeholder="Sin inicio"
            allowClear
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={idFin}>Fin (opcional)</Label>
          <DatePicker
            id={idFin}
            name="finFecha"
            value={finFecha}
            hoy={hoy}
            onChange={setFinFecha}
            placeholder="Sin fin"
            allowClear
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
