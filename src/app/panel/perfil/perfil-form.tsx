"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { actualizarPerfilAction, type PerfilFormState } from "./actions";

const initialState: PerfilFormState = {};

interface PerfilFormProps {
  nombre: string;
}

export function PerfilForm({ nombre }: PerfilFormProps) {
  const [state, formAction, pending] = useActionState(
    actualizarPerfilAction,
    initialState
  );
  const ultimoStateRef = useRef<PerfilFormState>(initialState);

  useEffect(() => {
    if (ultimoStateRef.current === state) {
      return;
    }
    ultimoStateRef.current = state;
    if (state.error) {
      toast.error(state.error);
    } else if (state.ok) {
      toast.success("Perfil actualizado.");
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="perfil-nombre">Nombre</Label>
        <Input
          id="perfil-nombre"
          name="nombre"
          defaultValue={nombre}
          maxLength={60}
          required
        />
      </div>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.ok ? (
        <p className="text-sm text-muted-foreground">Perfil actualizado.</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
