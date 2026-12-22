"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { InvitacionPendiente } from "@/server/queries/invitaciones";

import {
  crearInvitacionAction,
  desligarBarberoAction,
  revocarInvitacionAction,
} from "./actions";

interface InvitacionBarberoProps {
  barberoId: string;
  usuarioId: string | null;
  invitaciones: InvitacionPendiente[];
}

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function InvitacionBarbero({
  barberoId,
  usuarioId,
  invitaciones,
}: InvitacionBarberoProps) {
  const [email, setEmail] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [expiraAt, setExpiraAt] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [confirmarDesligar, setConfirmarDesligar] = useState(false);

  function invitar() {
    setError(null);
    setLink(null);
    setCopiado(false);

    startTransition(async () => {
      const result = await crearInvitacionAction(barberoId, email);
      if (!result.ok || !result.token) {
        const mensajeError =
          result.error ?? "No pudimos crear la invitación.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }

      toast.success("Invitación creada.");
      setLink(`${window.location.origin}/invitacion/${result.token}`);
      setExpiraAt(result.expiraAt ?? null);
      setEmail("");
    });
  }

  async function copiar() {
    if (!link) {
      return;
    }

    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      toast.success("Enlace copiado.");
    } catch {
      const mensajeError = "No pudimos copiar el enlace. Cópialo manualmente.";
      setError(mensajeError);
      toast.error(mensajeError);
    }
  }

  function revocar(invitacionId: string) {
    setError(null);
    startTransition(async () => {
      const result = await revocarInvitacionAction(invitacionId);
      if (!result.ok) {
        const mensajeError =
          result.error ?? "No pudimos revocar la invitación.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }
      toast.success("Invitación revocada.");
    });
  }

  function desligar(): Promise<boolean> {
    setError(null);
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        const result = await desligarBarberoAction(barberoId);
        if (!result.ok) {
          const mensajeError =
            result.error ?? "No pudimos desvincular al barbero.";
          setError(mensajeError);
          toast.error(mensajeError);
          resolve(false);
          return;
        }
        toast.success("Barbero desvinculado.");
        resolve(true);
      });
    });
  }

  return (
    <div className="space-y-3">
      {usuarioId ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Este barbero ya tiene un usuario vinculado.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => setConfirmarDesligar(true)}
          >
            Desvincular usuario
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor={`invitacion-email-${barberoId}`}>
            Correo (opcional)
          </Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id={`invitacion-email-${barberoId}`}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="barbero@correo.com"
              className="max-w-xs"
            />
            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={invitar}
            >
              Crear invitación
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Comparte el enlace con tu barbero. Expira en 7 días y solo puede
            usarse una vez.
          </p>
        </div>
      )}

      {link ? (
        <div className="space-y-2 rounded-md border bg-muted/40 p-3">
          <p className="text-sm font-medium">Enlace de invitación</p>
          <p className="break-all text-sm">{link}</p>
          {expiraAt ? (
            <p className="text-xs text-muted-foreground">
              Expira el {formatFecha(expiraAt)}.
            </p>
          ) : null}
          <Button type="button" size="sm" variant="outline" onClick={copiar}>
            {copiado ? "Enlace copiado" : "Copiar enlace"}
          </Button>
        </div>
      ) : null}

      {invitaciones.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Invitaciones pendientes</p>
          <ul className="space-y-2">
            {invitaciones.map((invitacion) => (
              <li
                key={invitacion.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
              >
                <span className="text-muted-foreground">
                  {invitacion.email ?? "Sin correo"} · expira el{" "}
                  {formatFecha(invitacion.expiraAt)}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => revocar(invitacion.id)}
                >
                  Revocar
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirmarDesligar}
        onOpenChange={setConfirmarDesligar}
        variante="aviso"
        titulo="¿Desvincular a este barbero?"
        texto="Perderá el acceso al panel con su usuario. Su registro, horarios e historial se conservan."
        textoConfirmar="Sí, desvincular"
        textoCargando="Desvinculando..."
        cargando={pending}
        onConfirm={desligar}
      />
    </div>
  );
}
