"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { crearCitaManualAction } from "./actions";

interface Opcion {
  id: string;
  nombre: string;
}

interface CitaManualFormProps {
  barberos: Opcion[];
  servicios: Opcion[];
  fecha: string;
  barberoInicial?: string;
  onCreada?: () => void;
}

export function CitaManualForm({
  barberos,
  servicios,
  fecha,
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
        setError(result.error ?? "No pudimos crear la cita.");
        return;
      }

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
          <Select
            id="cita-barbero"
            value={barberoId}
            onChange={(event) => setBarberoId(event.target.value)}
          >
            {barberos.map((barbero) => (
              <option key={barbero.id} value={barbero.id}>
                {barbero.nombre}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cita-servicio">Servicio</Label>
          <Select
            id="cita-servicio"
            value={servicioId}
            onChange={(event) => setServicioId(event.target.value)}
          >
            {servicios.map((servicio) => (
              <option key={servicio.id} value={servicio.id}>
                {servicio.nombre}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cita-fecha">Fecha</Label>
          <Input
            id="cita-fecha"
            type="date"
            value={fecha}
            readOnly
            className="bg-muted/40"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cita-hora">Hora</Label>
          <Input
            id="cita-hora"
            type="time"
            value={hora}
            onChange={(event) => setHora(event.target.value)}
            required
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
