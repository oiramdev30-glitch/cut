"use client";

import { type FormEvent } from "react";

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
  borradorAjustesInicial,
  guardarAjustesBorrador,
  sonIgualesAjustes,
  type AccionesGuardadoAjustes,
  type BorradorAjustes,
} from "@/lib/ajustes-borrador";
import type { ResultadoPaso } from "@/lib/borrador";

import {
  FormularioConBarra,
  type EstadoFormularioBorrador,
  type ResultadoGuardarBorrador,
} from "../_components/formulario-con-barra";
import { actualizarAjustesAction } from "./actions";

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

const accionesAjustes: AccionesGuardadoAjustes = {
  actualizar: async (campos) => {
    const formData = new FormData();
    formData.set("nombre", campos.nombre);
    formData.set("telefono", campos.telefono);
    formData.set("direccion", campos.direccion);
    formData.set("pasoAgendaMin", campos.pasoAgendaMin);
    formData.set("antelacionMinMin", campos.antelacionMinMin);
    formData.set("anticipacionMaxDias", campos.anticipacionMaxDias);
    formData.set("bufferMin", campos.bufferMin);
    formData.set("horasLimiteCancelacion", campos.horasLimiteCancelacion);

    const resultado = await actualizarAjustesAction({}, formData);
    if (!resultado.ok) {
      const paso: ResultadoPaso<undefined> = {
        ok: false,
        error: resultado.error ?? "No pudimos guardar los ajustes.",
      };
      return paso;
    }

    return { ok: true };
  },
};

function guardarAjustes(
  borrador: BorradorAjustes,
  guardado: BorradorAjustes,
): Promise<ResultadoGuardarBorrador<BorradorAjustes>> {
  return guardarAjustesBorrador({
    borrador,
    guardado,
    acciones: accionesAjustes,
  });
}

export function AjustesForm({ barberia }: AjustesFormProps) {
  return (
    <FormularioConBarra
      valorInicial={borradorAjustesInicial(barberia)}
      sonIguales={sonIgualesAjustes}
      guardar={guardarAjustes}
      destinoRegreso="/panel"
      mensajeExito="Ajustes guardados."
    >
      {(estado) => <AjustesCampos barberia={barberia} estado={estado} />}
    </FormularioConBarra>
  );
}

interface AjustesCamposProps {
  barberia: AjustesFormProps["barberia"];
  estado: EstadoFormularioBorrador<BorradorAjustes>;
}

function AjustesCampos({ barberia, estado }: AjustesCamposProps) {
  const { borrador, setBorrador } = estado;

  function actualizar(
    campo: keyof BorradorAjustes,
    valor: string,
  ) {
    setBorrador((previo) => ({ ...previo, [campo]: valor }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void estado.guardarCambios();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="ajustes-nombre">Nombre de la barbería</Label>
        <Input
          id="ajustes-nombre"
          value={borrador.nombre}
          onChange={(event) => actualizar("nombre", event.target.value)}
          maxLength={120}
          required
          disabled={estado.guardando}
          className="min-h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ajustes-telefono">WhatsApp</Label>
        <Input
          id="ajustes-telefono"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={borrador.telefono}
          onChange={(event) => actualizar("telefono", event.target.value)}
          placeholder="33 1234 5678"
          required
          disabled={estado.guardando}
          className="min-h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ajustes-direccion">Dirección (opcional)</Label>
        <Input
          id="ajustes-direccion"
          autoComplete="street-address"
          value={borrador.direccion}
          onChange={(event) => actualizar("direccion", event.target.value)}
          maxLength={200}
          disabled={estado.guardando}
          className="min-h-11"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ajustes-paso">Paso de agenda</Label>
          <Select
            value={borrador.pasoAgendaMin}
            onValueChange={(valor) => actualizar("pasoAgendaMin", valor)}
            disabled={estado.guardando}
          >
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
            type="number"
            inputMode="numeric"
            min={0}
            max={1440}
            value={borrador.antelacionMinMin}
            onChange={(event) =>
              actualizar("antelacionMinMin", event.target.value)
            }
            required
            disabled={estado.guardando}
            className="min-h-11"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ajustes-anticipacion">
            Anticipación máxima (días)
          </Label>
          <Input
            id="ajustes-anticipacion"
            type="number"
            inputMode="numeric"
            min={1}
            max={90}
            value={borrador.anticipacionMaxDias}
            onChange={(event) =>
              actualizar("anticipacionMaxDias", event.target.value)
            }
            required
            disabled={estado.guardando}
            className="min-h-11"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ajustes-buffer">Buffer entre citas (min)</Label>
          <Input
            id="ajustes-buffer"
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            value={borrador.bufferMin}
            onChange={(event) => actualizar("bufferMin", event.target.value)}
            required
            disabled={estado.guardando}
            className="min-h-11"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ajustes-cancelacion">
            Límite de cancelación (horas)
          </Label>
          <Input
            id="ajustes-cancelacion"
            type="number"
            inputMode="numeric"
            min={0}
            max={72}
            value={borrador.horasLimiteCancelacion}
            onChange={(event) =>
              actualizar("horasLimiteCancelacion", event.target.value)
            }
            required
            disabled={estado.guardando}
            className="min-h-11"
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

      {estado.error ? (
        <p className="text-sm text-destructive" role="alert">
          {estado.error}
        </p>
      ) : null}
    </form>
  );
}
