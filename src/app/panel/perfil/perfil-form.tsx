"use client";

import { type FormEvent } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ResultadoPaso } from "@/lib/borrador";
import {
  borradorPerfilInicial,
  guardarPerfilBorrador,
  sonIgualesPerfil,
  type AccionesGuardadoPerfil,
  type BorradorPerfil,
} from "@/lib/perfil-borrador";

import {
  FormularioConBarra,
  type EstadoFormularioBorrador,
  type ResultadoGuardarBorrador,
} from "../_components/formulario-con-barra";
import { actualizarPerfilAction } from "./actions";

interface PerfilFormProps {
  nombre: string;
}

const accionesPerfil: AccionesGuardadoPerfil = {
  actualizar: async (campos) => {
    const formData = new FormData();
    formData.set("nombre", campos.nombre);

    const resultado = await actualizarPerfilAction({}, formData);
    if (!resultado.ok) {
      const paso: ResultadoPaso<undefined> = {
        ok: false,
        error: resultado.error ?? "No pudimos guardar tu perfil.",
      };
      return paso;
    }

    return { ok: true };
  },
};

function guardarPerfil(
  borrador: BorradorPerfil,
  guardado: BorradorPerfil,
): Promise<ResultadoGuardarBorrador<BorradorPerfil>> {
  return guardarPerfilBorrador({
    borrador,
    guardado,
    acciones: accionesPerfil,
  });
}

export function PerfilForm({ nombre }: PerfilFormProps) {
  return (
    <FormularioConBarra
      valorInicial={borradorPerfilInicial(nombre)}
      sonIguales={sonIgualesPerfil}
      guardar={guardarPerfil}
      destinoRegreso="/panel"
      mensajeExito="Perfil actualizado."
    >
      {(estado) => <PerfilCampos estado={estado} />}
    </FormularioConBarra>
  );
}

interface PerfilCamposProps {
  estado: EstadoFormularioBorrador<BorradorPerfil>;
}

function PerfilCampos({ estado }: PerfilCamposProps) {
  const { borrador, setBorrador } = estado;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void estado.guardarCambios();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="perfil-nombre">Nombre</Label>
        <Input
          id="perfil-nombre"
          value={borrador.nombre}
          onChange={(event) =>
            setBorrador((previo) => ({ ...previo, nombre: event.target.value }))
          }
          maxLength={60}
          required
          disabled={estado.guardando}
          className="min-h-11"
        />
      </div>

      {estado.error ? (
        <p className="text-sm text-destructive" role="alert">
          {estado.error}
        </p>
      ) : null}
    </form>
  );
}
