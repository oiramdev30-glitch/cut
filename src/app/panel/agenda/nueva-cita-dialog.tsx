"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { CitaManualForm } from "./cita-manual-form";

interface Opcion {
  id: string;
  nombre: string;
}

interface NuevaCitaDialogProps {
  barberos: Opcion[];
  servicios: Opcion[];
  fecha: string;
  /** Hoy en la zona de la barbería ("YYYY-MM-DD"), calculado en servidor. */
  hoy: string;
  /** Paso de agenda resuelto por barbero, para la rejilla de horas. */
  pasoPorBarbero?: Record<string, number>;
  barberoInicial?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "secondary";
  triggerSize?: ComponentProps<typeof Button>["size"];
  triggerClassName?: string;
  triggerIcono?: boolean;
}

export function NuevaCitaDialog({
  barberos,
  servicios,
  fecha,
  hoy,
  pasoPorBarbero,
  barberoInicial,
  triggerLabel = "Nueva cita",
  triggerVariant = "default",
  triggerSize = "sm",
  triggerClassName,
  triggerIcono = false,
}: NuevaCitaDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          size={triggerSize}
          variant={triggerVariant}
          className={triggerClassName}
        >
          {triggerIcono ? <Plus aria-hidden="true" /> : null}
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="panel-theme">
        <DialogHeader>
          <DialogTitle>Nueva cita manual</DialogTitle>
          <DialogDescription>
            Agenda a un cliente aunque no haya reservado en línea.
          </DialogDescription>
        </DialogHeader>
        <CitaManualForm
          barberos={barberos}
          servicios={servicios}
          fecha={fecha}
          hoy={hoy}
          pasoPorBarbero={pasoPorBarbero}
          barberoInicial={barberoInicial}
          onCreada={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
