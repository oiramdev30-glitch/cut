"use client";

import { useState, useTransition } from "react";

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

  function run(action: (id: string) => Promise<ServicioAccionState>) {
    setError(null);
    startTransition(async () => {
      const result = await action(servicioId);
      if (!result.ok) {
        setError(result.error ?? "No pudimos completar la acción.");
      }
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
              onClick={() => run(archivarServicioAction)}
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
    </div>
  );
}
