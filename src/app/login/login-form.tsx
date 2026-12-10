"use client";

import { AlertCircle } from "lucide-react";
import { useActionState } from "react";

import { PasswordInput } from "@/app/_components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { loginAction } from "./actions";
import type { LoginFormState } from "./actions";

const initialState: LoginFormState = {};

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialState
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />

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
          autoComplete="current-password"
          placeholder="Tu contraseña"
          required
        />
        {state.fieldErrors?.password ? (
          <p className="text-sm text-destructive">
            {state.fieldErrors.password}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="min-h-12 w-full"
        size="lg"
        disabled={pending}
      >
        {pending ? "Entrando..." : "Iniciar sesión"}
      </Button>
    </form>
  );
}
