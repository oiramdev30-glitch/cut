"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/time-picker";

import { crearCitaManualAction } from "./actions";

interface Opcion {
  id: string;
  nombre: string;
}

interface CitaManualFormProps {
  barberos: Opcion[];
  servicios: Opcion[];
  fecha: string;
  /** Hoy en la zona de la barbería ("YYYY-MM-DD"), calculado en servidor. */
  hoy: string;
  /** Paso de agenda resuelto por barbero, para la rejilla de horas. */
  pasoPorBarbero?: Record<string, number>;
  barberoInicial?: string;
  onCreada?: () => void;
}

export function CitaManualForm({
  barberos,
  servicios,
  fecha,
  hoy,
  pasoPorBarbero,
  barberoInicial,
  onCreada,
}: CitaManualFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [barberoId, setBarberoId] = useState(
    barberoInicial ?? barberos[0]?.id ?? ""
  );
  const [servicioId, setServicioId] = useState(servicios[0]?.id ?? "");
  const [hora, setHora] = useState("09:00");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");

  if (barberos.length === 0 || servicios.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Necesitas al menos un barbero y un servicio activo para crear citas
        manuales.
      </p>
    );
  }

  function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMensaje(null);

    startTransition(async () => {
      const result = await crearCitaManualAction({
        barberoId,
        servicioId,
        fecha,
        hora,
        nombre,
        telefono,
        notas: notas.trim() === "" ? undefined : notas,
      });

      if (!result.ok) {
        const mensajeError = result.error ?? "No pudimos crear la cita.";
        setError(mensajeError);
        toast.error(mensajeError);
        return;
      }

      toast.success(result.message ?? "Cita creada.");
      setMensaje(result.message ?? "Cita creada.");
      setNombre("");
      setTelefono("");
      setNotas("");
      router.refresh();
      onCreada?.();
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cita-barbero">Barbero</Label>
          <Select value={barberoId || undefined} onValueChange={setBarberoId}>
            <SelectTrigger id="cita-barbero">
              <SelectValue placeholder="Elige un barbero" />
            </SelectTrigger>
            <SelectContent>
              {barberos.map((barbero) => (
                <SelectItem key={barbero.id} value={barbero.id}>
                  {barbero.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cita-servicio">Servicio</Label>
          <Select
            value={servicioId || undefined}
            onValueChange={setServicioId}
          >
            <SelectTrigger id="cita-servicio">
              <SelectValue placeholder="Elige un servicio" />
            </SelectTrigger>
            <SelectContent>
              {servicios.map((servicio) => (
                <SelectItem key={servicio.id} value={servicio.id}>
                  {servicio.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cita-fecha">Fecha</Label>
          <DatePicker id="cita-fecha" value={fecha} hoy={hoy} readOnly />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cita-hora">Hora</Label>
          <TimePicker
            id="cita-hora"
            value={hora}
            onChange={setHora}
            pasoMin={pasoPorBarbero?.[barberoId] ?? 15}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cita-nombre">Nombre del cliente</Label>
          <Input
            id="cita-nombre"
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            placeholder="Juan Pérez"
            autoComplete="name"
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cita-telefono">WhatsApp</Label>
          <Input
            id="cita-telefono"
            value={telefono}
            onChange={(event) => setTelefono(event.target.value)}
            placeholder="5512345678"
            inputMode="tel"
            autoComplete="tel"
            required
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="cita-notas">Notas (opcional)</Label>
        <Textarea
          id="cita-notas"
          value={notas}
          onChange={(event) => setNotas(event.target.value)}
          maxLength={500}
          placeholder="Referencias, preferencias o detalles del cliente"
        />
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {mensaje ? (
        <p className="text-sm text-muted-foreground">{mensaje}</p>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Creando…" : "Crear cita"}
      </Button>
    </form>
  );
}
