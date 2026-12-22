"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { formatFechaLabel } from "@/lib/agenda";
import { utcToLocal } from "@/lib/time";
import type { AgendaBloqueo } from "@/server/queries/agenda";

import { eliminarBloqueoAction } from "./actions";

interface BloqueoListaProps {
  bloqueos: AgendaBloqueo[];
  timezone: string;
  puedeEditar: boolean;
}

export function BloqueoLista({
  bloqueos,
  timezone,
  puedeEditar,
}: BloqueoListaProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (bloqueos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay bloqueos próximos.
      </p>
    );
  }

  function eliminar(bloqueoId: string) {
    setError(null);
    startTransition(async () => {
      const result = await eliminarBloqueoAction(bloqueoId);
      if (!result.ok) {
        const mensajeError =
          result.error ?? "No pudimos eliminar el bloqueo.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }
      toast.success("Bloqueo eliminado.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {bloqueos.map((bloqueo) => {
        const inicio = utcToLocal(new Date(bloqueo.inicio), timezone);
        const fin = utcToLocal(new Date(bloqueo.fin), timezone);
        const diaCompleto =
          inicio.hora === "00:00" && fin.hora === "00:00";
        const rango = diaCompleto
          ? "Todo el día"
          : `${inicio.hora} – ${fin.hora}`;

        return (
          <div
            key={bloqueo.id}
            className="flex items-start justify-between gap-3 rounded-lg border p-3"
          >
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {formatFechaLabel(inicio.fecha)} · {rango}
              </p>
              <p className="text-xs text-muted-foreground">
                {bloqueo.barberoNombre ?? "Todos los barberos"}
                {bloqueo.motivo ? ` · ${bloqueo.motivo}` : ""}
              </p>
            </div>
            {puedeEditar ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => eliminar(bloqueo.id)}
              >
                Quitar
              </Button>
            ) : null}
          </div>
        );
      })}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
