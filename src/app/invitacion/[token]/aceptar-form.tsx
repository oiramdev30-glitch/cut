"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import { aceptarInvitacionAction } from "./actions";

interface AceptarFormProps {
  token: string;
}

export function AceptarForm({ token }: AceptarFormProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function aceptar() {
    setError(null);
    startTransition(async () => {
      const result = await aceptarInvitacionAction(token);
      if (!result.ok) {
        setError(result.error ?? "No pudimos aceptar la invitación.");
      }
    });
  }

  return (
    <div className="space-y-3">
      <Button type="button" disabled={pending} onClick={aceptar}>
        {pending ? "Aceptando…" : "Aceptar invitación"}
      </Button>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
