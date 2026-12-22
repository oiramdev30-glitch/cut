"use client";

import { Pencil, Save, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { NotaAdminItem } from "@/server/queries/admin";

import {
  borrarNotaAction,
  crearNotaAction,
  editarNotaAction,
} from "../../actions";

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

interface NotasPanelProps {
  barberiaId: string;
  notas: NotaAdminItem[];
}

export function NotasPanel({ barberiaId, notas }: NotasPanelProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState("");
  const [borrandoId, setBorrandoId] = useState<string | null>(null);

  function crear() {
    const texto = nuevo.trim();
    if (!texto) {
      setError("Escribe la nota antes de guardarla.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await crearNotaAction(barberiaId, texto);
      if (!result.ok) {
        const mensajeError = result.error ?? "No pudimos guardar la nota.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }
      toast.success("Nota guardada.");
      setNuevo("");
    });
  }

  function empezarEdicion(nota: NotaAdminItem) {
    setError(null);
    setEditandoId(nota.id);
    setTextoEdicion(nota.texto);
  }

  function guardarEdicion(notaId: string) {
    const texto = textoEdicion.trim();
    if (!texto) {
      setError("La nota no puede quedar vacía.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await editarNotaAction(barberiaId, notaId, texto);
      if (!result.ok) {
        const mensajeError = result.error ?? "No pudimos editar la nota.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }
      toast.success("Nota actualizada.");
      setEditandoId(null);
      setTextoEdicion("");
    });
  }

  function borrar(notaId: string): Promise<boolean> {
    setError(null);
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const result = await borrarNotaAction(barberiaId, notaId);
        if (!result.ok) {
          const mensajeError =
            result.error ?? "No pudimos borrar la nota.";
          setError(mensajeError);
          toast.error(mensajeError);
          resolve(false);
          return;
        }
        toast.success("Nota borrada.");
        resolve(true);
      });
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Notas internas</h2>
        <span className="text-xs text-muted-foreground">
          {notas.length} nota(s)
        </span>
      </div>

      <div className="space-y-2">
        <Textarea
          value={nuevo}
          onChange={(event) => setNuevo(event.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Escribe una nota interna (máximo 2000 caracteres)."
          className="bg-secondary"
          aria-label="Nueva nota interna"
        />
        <Button
          type="button"
          className="min-h-11 w-full sm:w-auto"
          disabled={pending}
          onClick={crear}
        >
          Guardar nota
        </Button>
      </div>

      {notas.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Todavía no hay notas para esta barbería.
        </p>
      ) : (
        <ul className="space-y-2">
          {notas.map((nota) => (
            <li
              key={nota.id}
              className="space-y-2 rounded-xl border border-border bg-secondary p-3"
            >
              {editandoId === nota.id ? (
                <>
                  <Textarea
                    value={textoEdicion}
                    onChange={(event) => setTextoEdicion(event.target.value)}
                    maxLength={2000}
                    rows={3}
                    className="bg-background"
                    aria-label="Editar nota interna"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      className="min-h-11 flex-1"
                      disabled={pending}
                      onClick={() => guardarEdicion(nota.id)}
                    >
                      <Save aria-hidden="true" />
                      Guardar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 border-border bg-background"
                      disabled={pending}
                      onClick={() => {
                        setEditandoId(null);
                        setTextoEdicion("");
                      }}
                    >
                      <X aria-hidden="true" />
                      Cancelar
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="whitespace-pre-wrap text-sm text-foreground">
                    {nota.texto}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground">
                      {formatFecha(nota.createdAt)}
                      {nota.creadaPorEmail ? ` · ${nota.creadaPorEmail}` : ""}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-10 border-border bg-background"
                        disabled={pending}
                        onClick={() => empezarEdicion(nota)}
                      >
                        <Pencil aria-hidden="true" />
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-10 border-status-cancelled/40 bg-status-cancelled-bg text-status-cancelled hover:bg-status-cancelled-bg/80"
                        disabled={pending}
                        onClick={() => setBorrandoId(nota.id)}
                      >
                        <Trash2 aria-hidden="true" />
                        Borrar
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={borrandoId !== null}
        onOpenChange={(abierto) => {
          if (!abierto) {
            setBorrandoId(null);
          }
        }}
        variante="peligro"
        titulo="¿Borrar esta nota?"
        texto="La nota interna se eliminará. Esta acción no se puede deshacer."
        textoConfirmar="Sí, borrar"
        textoCargando="Borrando..."
        cargando={pending}
        onConfirm={async () =>
          borrandoId ? borrar(borrandoId) : false
        }
      />
    </section>
  );
}
