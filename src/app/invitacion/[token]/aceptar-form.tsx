"use client";

import { AlertCircle } from "lucide-react";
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
    <div className="flex flex-col gap-3">
      {error ? (
        <div
          className="flex items-start gap-2 rounded-md border border-status-cancelled bg-status-cancelled-bg p-3"
          role="alert"
        >
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-status-cancelled"
            aria-hidden="true"
          />
          <p className="text-[13px] text-status-cancelled text-pretty">
            {error}
          </p>
        </div>
      ) : null}

      <Button
        type="button"
        className="min-h-12 w-full"
        size="lg"
        disabled={pending}
        onClick={aceptar}
      >
        {pending ? "Aceptando…" : "Aceptar invitación"}
      </Button>
    </div>
  );
}
