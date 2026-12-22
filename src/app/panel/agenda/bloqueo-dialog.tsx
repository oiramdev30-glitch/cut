"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { BloqueoForm } from "./bloqueo-form";

interface Opcion {
  id: string;
  nombre: string;
}

interface BloqueoDialogProps {
  barberos: Opcion[];
  fecha: string;
  timezone: string;
  /** Hoy en la zona de la barbería ("YYYY-MM-DD"), calculado en servidor. */
  hoy: string;
  /** Paso de agenda de la barbería para la rejilla de horas. */
  pasoMin?: number;
  triggerLabel?: string;
}

export function BloqueoDialog({
  barberos,
  fecha,
  timezone,
  hoy,
  pasoMin,
  triggerLabel = "Bloquear",
}: BloqueoDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="panel-theme">
        <DialogHeader>
          <DialogTitle>Nuevo bloqueo</DialogTitle>
          <DialogDescription>
            Bloquea un día completo o un rango de horas. No impide agendar, pero
            te avisa si hay citas confirmadas dentro.
          </DialogDescription>
        </DialogHeader>
        <BloqueoForm
          barberos={barberos}
          fecha={fecha}
          timezone={timezone}
          hoy={hoy}
          pasoMin={pasoMin}
          onCreado={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
