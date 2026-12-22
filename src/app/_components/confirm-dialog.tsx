"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ConfirmDialogVariante = "peligro" | "aviso" | "exito" | "info";

const VARIANTE_META: Record<
  ConfirmDialogVariante,
  { icon: LucideIcon; claseIcono: string; claseBoton: string }
> = {
  peligro: {
    icon: AlertTriangle,
    claseIcono:
      "border-status-cancelled/40 bg-status-cancelled-bg text-status-cancelled",
    claseBoton: "",
  },
  aviso: {
    icon: TriangleAlert,
    claseIcono:
      "border-status-noshow/40 bg-status-noshow-bg text-status-noshow",
    claseBoton: "",
  },
  exito: {
    icon: CheckCircle2,
    claseIcono:
      "border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed",
    claseBoton: "",
  },
  info: {
    icon: Info,
    claseIcono: "border-brand/40 bg-brand-muted text-brand-bright",
    claseBoton: "",
  },
};

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (abierto: boolean) => void;
  /**
   * Se ejecuta al confirmar. Si devuelve `false`, el diálogo permanece
   * abierto (por ejemplo, cuando la acción falló y se muestra el error);
   * en cualquier otro caso se cierra tras resolver la promesa.
   */
  onConfirm: () => void | boolean | Promise<void | boolean>;
  titulo: string;
  texto?: ReactNode;
  variante?: ConfirmDialogVariante;
  /** Icono alternativo; por defecto sale de la variante. */
  icono?: LucideIcon;
  textoConfirmar: string;
  textoCargando?: string;
  textoCancelar?: string;
  /** Estado de carga externo; se combina con el de `onConfirm`. */
  cargando?: boolean;
  /**
   * Si es `false`, `onConfirm` decide el cierre (p. ej., cambiando `open`
   * en su propio estado) y el diálogo no se cierra solo al confirmar.
   */
  cerrarAlConfirmar?: boolean;
}

/**
 * Confirmación propia sobre `AlertDialog` de Radix: variantes con icono,
 * botones de 44 px con estado de carga y cierre solo explícito (ni clic
 * fuera ni Escape cierran sin responder; Escape sí cancela por Radix).
 * Reemplaza cualquier confirmación nativa del navegador.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  titulo,
  texto,
  variante = "peligro",
  icono,
  textoConfirmar,
  textoCargando,
  textoCancelar = "Cancelar",
  cargando = false,
  cerrarAlConfirmar = true,
}: ConfirmDialogProps) {
  const [confirmando, setConfirmando] = useState(false);
  const meta = VARIANTE_META[variante];
  const Icon = icono ?? meta.icon;
  const ocupado = cargando || confirmando;

  async function manejarConfirmar(evento: React.MouseEvent) {
    // El Action de Radix cerraría el diálogo; el cierre lo decide esta
    // función según el resultado de `onConfirm`.
    evento.preventDefault();
    if (ocupado) {
      return;
    }

    setConfirmando(true);
    try {
      const resultado = await onConfirm();
      if (resultado !== false && cerrarAlConfirmar) {
        onOpenChange(false);
      }
    } catch {
      // La acción reportó su propio error; el diálogo se queda abierto.
    } finally {
      setConfirmando(false);
    }
  }

  function manejarCambio(abierto: boolean) {
    if (!abierto && ocupado) {
      return;
    }
    onOpenChange(abierto);
  }

  return (
    <AlertDialog open={open} onOpenChange={manejarCambio}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <span
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full border",
              meta.claseIcono,
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          {texto ? (
            <AlertDialogDescription>{texto}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 border-border"
              disabled={ocupado}
            >
              {textoCancelar}
            </Button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              type="button"
              variant={variante === "peligro" ? "destructive" : "default"}
              className={cn("min-h-11", meta.claseBoton)}
              disabled={ocupado}
              onClick={manejarConfirmar}
              aria-busy={ocupado}
            >
              {ocupado ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              {ocupado && textoCargando ? textoCargando : textoConfirmar}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
