"use client";

import { Pencil } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { estadoConfirmacionSalida, type ResultadoPaso } from "@/lib/borrador";
import {
  borradorServicioInicial,
  guardarServicioBorrador,
  sonIgualesServicio,
  type AccionesGuardadoServicio,
  type BorradorServicio,
} from "@/lib/servicio-borrador";

import {
  BarraGuardado,
  useBorrador,
  type ResultadoGuardarBorrador,
} from "../_components/formulario-con-barra";
import { actualizarServicioAction } from "./actions";

export interface ServicioEditable {
  id: string;
  nombre: string;
  duracionMin: number;
  precioCentavos: number;
  orden: number;
}

const accionesServicio: AccionesGuardadoServicio = {
  actualizar: async (servicioId, campos) => {
    const formData = new FormData();
    formData.set("servicioId", servicioId);
    formData.set("nombre", campos.nombre);
    formData.set("duracionMin", campos.duracionMin);
    formData.set("precio", campos.precio);
    formData.set("orden", campos.orden);

    const resultado = await actualizarServicioAction({}, formData);
    if (!resultado.ok) {
      const paso: ResultadoPaso<undefined> = {
        ok: false,
        error: resultado.error ?? "No pudimos guardar el servicio.",
      };
      return paso;
    }

    return { ok: true };
  },
};

/**
 * Edición de un servicio en diálogo con el patrón de borrador del panel:
 * "Guardar cambios" solo aparece con diferencias reales y cerrar con
 * cambios pide confirmación (los interruptores de la tarjeta quedan
 * fuera del diálogo y siguen siendo acciones inmediatas).
 */
export function ServicioEditarDialog({
  servicio,
}: {
  servicio: ServicioEditable;
}) {
  const [abierto, setAbierto] = useState(false);
  const [confirmarCerrar, setConfirmarCerrar] = useState(false);

  async function guardarServicio(
    borrador: BorradorServicio,
    guardado: BorradorServicio,
  ): Promise<ResultadoGuardarBorrador<BorradorServicio>> {
    const resultado = await guardarServicioBorrador({
      borrador,
      guardado,
      servicioId: servicio.id,
      acciones: accionesServicio,
    });

    if (resultado.ok) {
      setAbierto(false);
    }

    return resultado;
  }

  const estado = useBorrador({
    valorInicial: borradorServicioInicial(servicio),
    sonIguales: sonIgualesServicio,
    guardar: guardarServicio,
    destinoRegreso: "/panel/servicios",
    mensajeExito: "Servicio guardado.",
  });

  const { borrador, setBorrador } = estado;
  const confirmacion = estadoConfirmacionSalida(true);
  const prefijo = `servicio-${servicio.id}`;

  function solicitarCierre() {
    if (estado.hayCambios) {
      setConfirmarCerrar(true);
      return;
    }
    setAbierto(false);
  }

  function manejarCambioDialogo(siguiente: boolean) {
    if (siguiente) {
      setAbierto(true);
      return;
    }
    solicitarCierre();
  }

  function actualizar(campo: keyof BorradorServicio, valor: string) {
    setBorrador((previo) => ({ ...previo, [campo]: valor }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void estado.guardarCambios();
  }

  return (
    <>
      <Dialog open={abierto} onOpenChange={manejarCambioDialogo}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 border-border bg-card"
          >
            <Pencil aria-hidden="true" />
            Editar
          </Button>
        </DialogTrigger>

        <DialogContent className="panel-theme">
          <DialogHeader>
            <DialogTitle>Editar servicio</DialogTitle>
            <DialogDescription>
              Cambiar el precio o la duración no modifica las citas ya
              agendadas.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`${prefijo}-nombre`}>Nombre</Label>
              <Input
                id={`${prefijo}-nombre`}
                value={borrador.nombre}
                onChange={(event) => actualizar("nombre", event.target.value)}
                placeholder="Corte clásico"
                maxLength={60}
                required
                disabled={estado.guardando}
                className="min-h-11"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor={`${prefijo}-duracion`}>
                  Duración (min)
                </Label>
                <Input
                  id={`${prefijo}-duracion`}
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={480}
                  step={5}
                  value={borrador.duracionMin}
                  onChange={(event) =>
                    actualizar("duracionMin", event.target.value)
                  }
                  required
                  disabled={estado.guardando}
                  className="min-h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={`${prefijo}-precio`}>Precio (pesos)</Label>
                <Input
                  id={`${prefijo}-precio`}
                  inputMode="decimal"
                  placeholder="150.00"
                  value={borrador.precio}
                  onChange={(event) =>
                    actualizar("precio", event.target.value)
                  }
                  required
                  disabled={estado.guardando}
                  className="min-h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={`${prefijo}-orden`}>Orden</Label>
                <Input
                  id={`${prefijo}-orden`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={9999}
                  value={borrador.orden}
                  onChange={(event) => actualizar("orden", event.target.value)}
                  disabled={estado.guardando}
                  className="min-h-11"
                />
              </div>
            </div>

            {estado.error ? (
              <p className="text-sm text-destructive" role="alert">
                {estado.error}
              </p>
            ) : null}
          </form>

          <BarraGuardado
            variante="estatica"
            etiquetaRegresar="Cerrar"
            hayCambios={estado.hayCambios}
            guardando={estado.guardando}
            exito={estado.exito}
            mensajeExito={estado.mensajeExito}
            onRegresar={solicitarCierre}
            onGuardar={() => {
              void estado.guardarCambios();
            }}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmarCerrar}
        onOpenChange={setConfirmarCerrar}
        variante="aviso"
        titulo="Cambios sin guardar"
        texto={confirmacion.mensaje}
        textoConfirmar={confirmacion.botonDescartar}
        textoCancelar={confirmacion.botonSeguir}
        onConfirm={() => {
          estado.descartar();
          setAbierto(false);
          return true;
        }}
      />
    </>
  );
}
