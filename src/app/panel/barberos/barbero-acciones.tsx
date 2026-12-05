"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import {
  alternarBarberoAction,
  archivarBarberoAction,
  restaurarBarberoAction,
  type BarberoAccionState,
} from "./actions";

interface BarberoAccionesProps {
  barberoId: string;
  activo: boolean;
  archivado: boolean;
}

export function BarberoAcciones({
  barberoId,
  activo,
  archivado,
}: BarberoAccionesProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: (id: string) => Promise<BarberoAccionState>) {
    setError(null);
    startTransition(async () => {
      const result = await action(barberoId);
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
            onClick={() => run(restaurarBarberoAction)}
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
              onClick={() => run(alternarBarberoAction)}
            >
              {activo ? "Desactivar" : "Activar"}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={pending}
              onClick={() => run(archivarBarberoAction)}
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
