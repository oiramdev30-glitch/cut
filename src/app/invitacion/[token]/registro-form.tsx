"use client";

import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";

import { PasswordInput } from "@/app/_components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { registrarInvitacionAction } from "./actions";
import type { RegistroInvitacionState } from "./actions";

const initialState: RegistroInvitacionState = {};

interface RegistroInvitacionFormProps {
  token: string;
}

export function RegistroInvitacionForm({
  token,
}: RegistroInvitacionFormProps) {
  const [state, formAction, pending] = useActionState(
    registrarInvitacionAction.bind(null, token),
    initialState
  );
  const next = `/invitacion/${token}`;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error ? (
        <div
          className="flex items-start gap-2 rounded-md border border-status-cancelled bg-status-cancelled-bg p-3"
          role="alert"
        >
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-status-cancelled"
            aria-hidden="true"
          />
          <p className="text-[13px] text-status-cancelled text-pretty">
            {state.error}
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <Label htmlFor="email">Correo electrónico</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="tu@correo.com"
          className="min-h-11 bg-secondary"
          required
        />
        {state.fieldErrors?.email ? (
          <p className="text-sm text-destructive">{state.fieldErrors.email}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="password">Contraseña</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          required
        />
        {state.fieldErrors?.password ? (
          <p className="text-sm text-destructive">
            {state.fieldErrors.password}
          </p>
        ) : null}
      </div>

      {state.message ? (
        <p className="text-sm text-muted-foreground" role="status">
          {state.message}
        </p>
      ) : null}

      <Button
        type="submit"
        className="min-h-12 w-full"
        size="lg"
        disabled={pending}
      >
        {pending ? "Creando cuenta..." : "Crear mi cuenta"}
      </Button>

      <p className="text-center text-[13px] text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link
          className="font-medium text-brand-bright underline"
          href={`/login?next=${encodeURIComponent(next)}`}
        >
          Iniciar sesión
        </Link>
      </p>
    </form>
  );
}
