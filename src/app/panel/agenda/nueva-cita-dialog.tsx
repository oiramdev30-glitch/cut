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

import { CitaManualForm } from "./cita-manual-form";

interface Opcion {
  id: string;
  nombre: string;
}

interface NuevaCitaDialogProps {
  barberos: Opcion[];
  servicios: Opcion[];
  fecha: string;
  barberoInicial?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "secondary";
}

export function NuevaCitaDialog({
  barberos,
  servicios,
  fecha,
  barberoInicial,
  triggerLabel = "Nueva cita",
  triggerVariant = "default",
}: NuevaCitaDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant={triggerVariant}>
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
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
          barberoInicial={barberoInicial}
          onCreada={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
