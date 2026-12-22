"use client";

import { Megaphone, Pencil, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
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
  /** Hoy en la zona de la barbería ("YYYY-MM-DD"), calculado en servidor. */
  hoy: string;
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

function AvisoCard({ aviso, hoy }: { aviso: AvisoPanelItem; hoy: string }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    action: (id: string) => Promise<AvisoAccionState>,
    onSuccess?: () => void,
    mensajeExito?: string,
  ): Promise<boolean> {
    setError(null);
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const result = await action(aviso.id);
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
        onSuccess?.();
        resolve(true);
      });
    });
  }

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      {editing ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Editar aviso</h3>
          <AvisoForm
            aviso={aviso}
            hoy={hoy}
            onCancel={() => setEditing(false)}
          />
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
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <ConfirmDialog
            open={confirmDelete}
            onOpenChange={setConfirmDelete}
            variante="peligro"
            titulo="¿Eliminar este aviso?"
            texto="Tu aviso dejará de mostrarse en la página pública. Esta acción no se puede deshacer."
            textoConfirmar="Sí, eliminar"
            textoCargando="Eliminando..."
            cargando={pending}
            onConfirm={async () =>
              run(eliminarAvisoAction, undefined, "Aviso eliminado.")
            }
          />
        </div>
      )}
    </article>
  );
}

export function AvisosPanel({ avisos, timezone, hoy }: AvisosPanelProps) {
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
          <AvisoForm hoy={hoy} />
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
              <AvisoCard key={aviso.id} aviso={aviso} hoy={hoy} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
