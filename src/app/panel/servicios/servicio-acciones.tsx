"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { Button } from "@/components/ui/button";

import {
  alternarServicioAction,
  archivarServicioAction,
  restaurarServicioAction,
  type ServicioAccionState,
} from "./actions";

interface ServicioAccionesProps {
  servicioId: string;
  activo: boolean;
  archivado: boolean;
}

export function ServicioAcciones({
  servicioId,
  activo,
  archivado,
}: ServicioAccionesProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmarArchivar, setConfirmarArchivar] = useState(false);

  function run(
    action: (id: string) => Promise<ServicioAccionState>,
    mensajeExito?: string,
  ): Promise<boolean> {
    setError(null);
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const result = await action(servicioId);
        if (!result.ok) {
          const mensajeError =
            result.error ?? "No pudimos completar la acción.";
          setError(mensajeError);
          toast.error(mensajeError);
          resolve(false);
          return;
        }
        if (mensajeExito) {
          toast.success(mensajeExito);
        }
        resolve(true);
      });
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {archivado ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => run(restaurarServicioAction)}
          >
            Restaurar
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => run(alternarServicioAction)}
            >
              {activo ? "Desactivar" : "Activar"}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={pending}
              onClick={() => setConfirmarArchivar(true)}
            >
              Archivar
            </Button>
          </>
        )}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirmarArchivar}
        onOpenChange={setConfirmarArchivar}
        variante="aviso"
        titulo="¿Archivar este servicio?"
        texto="Dejará de ofrecerse a tus clientes. Podrás restaurarlo cuando quieras; tus citas anteriores no cambian."
        textoConfirmar="Sí, archivar"
        textoCargando="Archivando..."
        cargando={pending}
        onConfirm={async () =>
          run(archivarServicioAction, "Servicio archivado.")
        }
      />
    </div>
  );
}
