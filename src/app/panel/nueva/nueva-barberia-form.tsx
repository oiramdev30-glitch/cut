"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { crearBarberiaAction } from "./actions";
import type { NuevaBarberiaFormState } from "./actions";

const initialState: NuevaBarberiaFormState = {};

export function NuevaBarberiaForm() {
  const [state, formAction, pending] = useActionState(
    crearBarberiaAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="nombre">Nombre de la barbería</Label>
        <Input
          id="nombre"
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
        <Label htmlFor="slug">Enlace público</Label>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">/</span>
          <Input
            id="slug"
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
          <p className="text-sm text-destructive">{state.fieldErrors.slug}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="telefono">WhatsApp de la barbería</Label>
        <Input
          id="telefono"
          name="telefono"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="33 1234 5678"
          required
        />
        {state.fieldErrors?.telefono ? (
          <p className="text-sm text-destructive">
            {state.fieldErrors.telefono}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="direccion">Dirección (opcional)</Label>
        <Input
          id="direccion"
          name="direccion"
          autoComplete="street-address"
          placeholder="Calle, número y colonia"
          maxLength={200}
        />
        {state.fieldErrors?.direccion ? (
          <p className="text-sm text-destructive">
            {state.fieldErrors.direccion}
          </p>
        ) : null}
      </div>

      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creando barbería..." : "Crear barbería"}
      </Button>
    </form>
  );
}
