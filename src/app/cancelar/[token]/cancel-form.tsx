"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cancelErrorMessage } from "@/lib/booking-errors";
import type { CancelErrorCode } from "@/server/actions/types";
import { buildWhatsAppHref } from "@/lib/whatsapp";

import { cancelBookingAction } from "../actions";

interface CancelFormProps {
  token: string;
  barberiaSlug: string;
  telefonoWhatsapp: string | null;
  canCancel: boolean;
}

export function CancelForm({
  token,
  barberiaSlug,
  telefonoWhatsapp,
  canCancel,
}: CancelFormProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<CancelErrorCode | null>(null);

  const whatsapp = buildWhatsAppHref(
    telefonoWhatsapp,
    "Hola, necesito ayuda con la cancelación de mi cita."
  );

  async function handleCancel() {
    if (pending) {
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = await cancelBookingAction({ token });

      if (result.ok) {
        setSuccess(true);
        setConfirming(false);
        router.refresh();
        return;
      }

      setError(result.code);
    } catch {
      setError("ERROR_INTERNO");
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <div className="space-y-3" role="status">
        <p className="text-sm font-medium">
          Tu cita fue cancelada correctamente.
        </p>
        <Button asChild variant="outline">
          <Link href={`/${barberiaSlug}`}>Reservar otra cita</Link>
        </Button>
      </div>
    );
  }

  if (!canCancel) {
    return null;
  }

  return (
    <div className="space-y-3">
      {error ? (
        <div className="space-y-2" role="alert">
          <p className="text-sm text-destructive">
            {cancelErrorMessage(error)}
          </p>
          {error === "FUERA_DE_PLAZO" && whatsapp ? (
            <Button asChild variant="outline" size="sm">
              <a href={whatsapp} target="_blank" rel="noreferrer">
                Escribir por WhatsApp
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}

      {confirming ? (
        <div className="space-y-3">
          <p className="text-sm">
            ¿Seguro que deseas cancelar esta cita? Esta acción no se puede
            deshacer.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={handleCancel}
            >
              {pending ? "Cancelando..." : "Sí, cancelar"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              No, volver
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={() => setConfirming(true)}
        >
          Cancelar mi cita
        </Button>
      )}
    </div>
  );
}
