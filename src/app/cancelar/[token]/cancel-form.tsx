"use client";

import {
  CheckCircle2,
  Clock,
  MessageCircle,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { cancelErrorMessage } from "@/lib/booking-errors";
import { buildWhatsAppHref } from "@/lib/whatsapp";
import type { CancelErrorCode } from "@/server/actions/types";

import { cancelBookingAction } from "../actions";

interface CancelFormProps {
  token: string;
  barberiaSlug: string;
  telefonoWhatsapp: string | null;
  canCancel: boolean;
  resumen: string;
}

export function CancelForm({
  token,
  barberiaSlug,
  telefonoWhatsapp,
  canCancel,
  resumen,
}: CancelFormProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<CancelErrorCode | null>(null);

  const whatsapp = buildWhatsAppHref(
    telefonoWhatsapp,
    "Hola, necesito ayuda con la cancelación de mi cita."
  );

  async function handleCancel(): Promise<boolean> {
    if (pending) {
      return false;
    }

    setPending(true);
    setError(null);

    try {
      const result = await cancelBookingAction({ token });

      if (result.ok) {
        setSuccess(true);
        setOpen(false);
        toast.success("Cita cancelada.");
        router.refresh();
        return true;
      }

      setError(result.code);
      toast.error(cancelErrorMessage(result.code));
      setOpen(false);
      return true;
    } catch {
      setError("ERROR_INTERNO");
      toast.error(cancelErrorMessage("ERROR_INTERNO"));
      setOpen(false);
      return true;
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <section
        className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card p-6 text-center"
        role="status"
      >
        <div className="flex size-16 items-center justify-center rounded-full border border-status-confirmed bg-status-confirmed-bg">
          <CheckCircle2
            className="size-8 text-status-confirmed"
            aria-hidden="true"
          />
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">Cita cancelada con éxito</h2>
          <p className="text-sm text-muted-foreground text-pretty">
            Tu horario quedó liberado. Te esperamos en otra ocasión.
          </p>
        </div>
        <Link
          href={`/${barberiaSlug}`}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-brand px-4 text-sm font-semibold text-primary-foreground"
        >
          Reservar otra cita
        </Link>
      </section>
    );
  }

  if (!canCancel) {
    return (
      <section className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card p-6 text-center">
        <div className="flex size-12 items-center justify-center rounded-full border border-status-noshow bg-status-noshow-bg">
          <Clock className="size-6 text-status-noshow" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">
            Esta cita ya no se puede cancelar
          </h2>
          <p className="text-sm text-muted-foreground text-pretty">
            Si necesitas ayuda, contacta directamente a la barbería.
          </p>
        </div>
        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-status-confirmed bg-status-confirmed-bg px-4 text-sm font-semibold text-status-confirmed"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            Contactar por WhatsApp
          </a>
        ) : null}
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <div
          className="flex flex-col gap-2 rounded-lg border border-status-cancelled bg-status-cancelled-bg p-3"
          role="alert"
        >
          <p className="text-sm text-status-cancelled">
            {cancelErrorMessage(error)}
          </p>
          {error === "FUERA_DE_PLAZO" && whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-status-confirmed"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Escribir por WhatsApp
            </a>
          ) : null}
        </div>
      ) : null}

      <Button
        type="button"
        variant="outline"
        className="min-h-12 w-full border-status-cancelled bg-status-cancelled-bg text-status-cancelled hover:bg-status-cancelled-bg/80"
        onClick={() => setOpen(true)}
      >
        <XCircle className="size-5" aria-hidden="true" />
        Cancelar cita
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        variante="peligro"
        titulo="¿Cancelar tu cita?"
        texto={`Se liberará tu horario: ${resumen}. Esta acción no se puede deshacer.`}
        textoConfirmar="Sí, cancelar cita"
        textoCargando="Cancelando..."
        textoCancelar="Mantener cita"
        cargando={pending}
        onConfirm={handleCancel}
      />

      <p className="text-center text-[13px] text-muted-foreground text-pretty">
        Puedes cancelar sin costo hasta el límite de tiempo de la barbería.
      </p>
    </div>
  );
}
