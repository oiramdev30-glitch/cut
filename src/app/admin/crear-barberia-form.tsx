"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { crearBarberiaAdminAction } from "./actions";
import type { AdminCrearFormState } from "./actions";

const initialState: AdminCrearFormState = {};

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function CrearBarberiaForm() {
  const [state, formAction, pending] = useActionState(
    crearBarberiaAdminAction,
    initialState
  );
  const [copiado, setCopiado] = useState(false);

  const path = state.token ? `/invitacion/${state.token}` : null;

  async function copiar() {
    if (!path) {
      return;
    }

    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="space-y-4">
      <form action={formAction} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="admin-nombre">Nombre de la barbería</Label>
          <Input
            id="admin-nombre"
            name="nombre"
            placeholder="Barbería Centro"
            maxLength={120}
            required
          />
          {state.fieldErrors?.nombre ? (
            <p className="text-sm text-destructive">
              {state.fieldErrors.nombre}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="admin-slug">Enlace público</Label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">/</span>
            <Input
              id="admin-slug"
              name="slug"
              placeholder="mi-barberia"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              minLength={3}
              maxLength={40}
              required
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Solo minúsculas, números y guiones. Entre 3 y 40 caracteres.
          </p>
          {state.fieldErrors?.slug ? (
            <p className="text-sm text-destructive">
              {state.fieldErrors.slug}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="admin-telefono">WhatsApp (opcional)</Label>
          <Input
            id="admin-telefono"
            name="telefono"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="33 1234 5678"
          />
          {state.fieldErrors?.telefono ? (
            <p className="text-sm text-destructive">
              {state.fieldErrors.telefono}
            </p>
          ) : null}
        </div>

        {state.error ? (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? "Creando barbería..." : "Crear barbería"}
        </Button>
      </form>

      {state.ok && path ? (
        <div className="space-y-2 rounded-md border bg-muted/40 p-3">
          <p className="text-sm font-medium">Enlace del dueño</p>
          <p className="break-all text-sm">{path}</p>
          {state.expiraAt ? (
            <p className="text-xs text-muted-foreground">
              Expira el {formatFecha(state.expiraAt)}. Compártelo con el dueño
              para que cree su cuenta y acepte la barbería.
            </p>
          ) : null}
          <Button type="button" size="sm" variant="outline" onClick={copiar}>
            {copiado ? "Enlace copiado" : "Copiar enlace"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
