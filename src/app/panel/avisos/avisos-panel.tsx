"use client";

import { Megaphone, Pencil, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { EmptyState } from "@/app/_components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { AvisoForm, type AvisoEditable } from "./aviso-form";
import {
  alternarAvisoAction,
  eliminarAvisoAction,
  type AvisoAccionState,
} from "./actions";

export interface AvisoPanelItem extends AvisoEditable {
  activo: boolean;
}

interface AvisosPanelProps {
  avisos: AvisoPanelItem[];
  timezone: string;
}

function formatFechaLocal(fecha: string | null): string | null {
  if (!fecha) {
    return null;
  }

  const [year, month, day] = fecha.split("-");
  if (!year || !month || !day) {
    return fecha;
  }

  return `${day}/${month}/${year}`;
}

function textoVigencia(item: AvisoPanelItem): string {
  const inicio = formatFechaLocal(item.inicioFecha);
  const fin = formatFechaLocal(item.finFecha);

  if (inicio && fin) {
    return `Del ${inicio} al ${fin}`;
  }
  if (inicio) {
    return `Desde ${inicio}`;
  }
  if (fin) {
    return `Hasta ${fin}`;
  }
  return "Sin fecha límite";
}

function AvisoCard({ aviso }: { aviso: AvisoPanelItem }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    action: (id: string) => Promise<AvisoAccionState>,
    onSuccess?: () => void
  ) {
    setError(null);
    startTransition(async () => {
      const result = await action(aviso.id);
      if (!result.ok) {
        setError(result.error ?? "No pudimos completar la acción.");
        return;
      }
      onSuccess?.();
    });
  }

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      {editing ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Editar aviso</h3>
          <AvisoForm aviso={aviso} onCancel={() => setEditing(false)} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={aviso.tipo === "importante" ? "destructive" : "secondary"}
            >
              {aviso.tipo === "importante" ? "Importante" : "Informativo"}
            </Badge>
            <Badge variant="outline">
              {aviso.activo ? "Activo" : "Inactivo"}
            </Badge>
          </div>

          <p className="text-sm whitespace-pre-line text-pretty">
            {aviso.texto}
          </p>

          <p className="text-xs text-muted-foreground">
            {textoVigencia(aviso)}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-4" aria-hidden="true" />
              Editar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => run(alternarAvisoAction)}
            >
              {aviso.activo ? "Desactivar" : "Activar"}
            </Button>

            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    run(eliminarAvisoAction, () => setConfirmDelete(false))
                  }
                >
                  Sí, eliminar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancelar
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={pending}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Eliminar
              </Button>
            )}
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </article>
  );
}

export function AvisosPanel({ avisos, timezone }: AvisosPanelProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Nuevo aviso</CardTitle>
          <CardDescription>
            Los avisos se muestran arriba del proceso de reserva en tu página
            pública. Son informativos y no bloquean las reservas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AvisoForm />
        </CardContent>
      </Card>

      <section className="space-y-3" aria-label="Avisos publicados">
        <div>
          <h2 className="text-base font-semibold">Avisos publicados</h2>
          <p className="text-sm text-muted-foreground">
            Zona horaria de la barbería: {timezone}.
          </p>
        </div>

        {avisos.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Aún no tienes avisos"
            description="Crea un aviso para informar a tus clientes sobre horarios especiales o promociones."
          />
        ) : (
          <div className="space-y-3">
            {avisos.map((aviso) => (
              <AvisoCard key={aviso.id} aviso={aviso} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
