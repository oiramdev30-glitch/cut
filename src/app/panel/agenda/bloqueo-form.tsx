"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatFechaLabel } from "@/lib/agenda";
import { utcToLocal } from "@/lib/time";
import type { CitaAfectada } from "@/server/queries/agenda";

import { crearBloqueoAction } from "./actions";

interface Opcion {
  id: string;
  nombre: string;
}

interface BloqueoFormProps {
  barberos: Opcion[];
  fecha: string;
  timezone: string;
  onCreado?: () => void;
}

export function BloqueoForm({
  barberos,
  fecha,
  timezone,
  onCreado,
}: BloqueoFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [afectadas, setAfectadas] = useState<CitaAfectada[]>([]);

  const [barberoId, setBarberoId] = useState("");
  const [diaCompleto, setDiaCompleto] = useState(true);
  const [horaInicio, setHoraInicio] = useState("12:00");
  const [horaFin, setHoraFin] = useState("13:00");
  const [motivo, setMotivo] = useState("");

  function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMensaje(null);
    setAfectadas([]);

    startTransition(async () => {
      const result = await crearBloqueoAction({
        barberoId: barberoId === "" ? null : barberoId,
        fechaInicio: fecha,
        horaInicio: diaCompleto ? undefined : horaInicio,
        horaFin: diaCompleto ? undefined : horaFin,
        diaCompleto,
        motivo: motivo.trim() === "" ? undefined : motivo,
      });

      if (!result.ok) {
        setError(result.error ?? "No pudimos crear el bloqueo.");
        return;
      }

      const afectadasResult = result.citasAfectadas ?? [];
      setMensaje(result.message ?? "Bloqueo creado.");
      setAfectadas(afectadasResult);
      router.refresh();

      if (afectadasResult.length === 0) {
        onCreado?.();
      }
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="bloqueo-barbero">Barbero</Label>
          <Select
            id="bloqueo-barbero"
            value={barberoId}
            onChange={(event) => setBarberoId(event.target.value)}
          >
            <option value="">Todos los barberos</option>
            {barberos.map((barbero) => (
              <option key={barbero.id} value={barbero.id}>
                {barbero.nombre}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="bloqueo-fecha">Fecha</Label>
          <Input
            id="bloqueo-fecha"
            type="date"
            value={fecha}
            readOnly
            className="bg-muted/40"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="bloqueo-dia-completo"
          type="checkbox"
          checked={diaCompleto}
          onChange={(event) => setDiaCompleto(event.target.checked)}
          className="size-4 rounded border-input"
        />
        <Label htmlFor="bloqueo-dia-completo">Todo el día</Label>
      </div>

      {!diaCompleto ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="bloqueo-inicio">Desde</Label>
            <Input
              id="bloqueo-inicio"
              type="time"
              value={horaInicio}
              onChange={(event) => setHoraInicio(event.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="bloqueo-fin">Hasta</Label>
            <Input
              id="bloqueo-fin"
              type="time"
              value={horaFin}
              onChange={(event) => setHoraFin(event.target.value)}
              required
            />
          </div>
        </div>
      ) : null}

      <div className="space-y-1">
        <Label htmlFor="bloqueo-motivo">Motivo (opcional)</Label>
        <Textarea
          id="bloqueo-motivo"
          value={motivo}
          onChange={(event) => setMotivo(event.target.value)}
          maxLength={200}
          placeholder="Comida, trámite, descanso…"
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

      {afectadas.length > 0 ? (
        <div className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <p className="font-medium">Citas confirmadas que quedan dentro del bloqueo:</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {afectadas.map((cita) => {
              const local = utcToLocal(new Date(cita.inicio), timezone);
              return (
                <li key={cita.id}>
                  {cita.clienteNombre ?? "Cliente"} ·{" "}
                  {formatFechaLabel(local.fecha)} {local.hora}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Bloqueando…" : "Crear bloqueo"}
      </Button>
    </form>
  );
}
