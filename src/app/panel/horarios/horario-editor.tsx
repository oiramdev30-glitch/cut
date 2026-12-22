"use client";

import { useState, useTransition } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TimePicker } from "@/components/ui/time-picker";
import { DIAS_SEMANA, type Intervalo } from "@/lib/schedule";

import {
  guardarHorariosAction,
  type GuardarHorariosState,
} from "./actions";

type Semana = Record<number, Intervalo[]>;

/** Radix Select no admite valores vacíos; este centinela es "ninguno". */
const SIN_ORIGEN = "__ninguno";

interface BarberoOpcion {
  id: string;
  nombre: string;
}

interface HorarioEditorProps {
  barberoId: string;
  pasoAgendaMin: number;
  inicial: Semana;
  barberos: BarberoOpcion[];
  horariosPorBarbero: Record<string, Semana>;
}

function semanaVacia(): Semana {
  const semana: Semana = {};
  for (let dia = 0; dia <= 6; dia += 1) {
    semana[dia] = [];
  }
  return semana;
}

function normalizarSemana(valor: Semana | undefined): Semana {
  const semana = semanaVacia();
  if (!valor) {
    return semana;
  }

  for (let dia = 0; dia <= 6; dia += 1) {
    semana[dia] = (valor[dia] ?? []).map((intervalo) => ({ ...intervalo }));
  }

  return semana;
}

function clonarIntervalos(intervalos: Intervalo[]): Intervalo[] {
  return intervalos.map((intervalo) => ({ ...intervalo }));
}

export function HorarioEditor({
  barberoId,
  pasoAgendaMin,
  inicial,
  barberos,
  horariosPorBarbero,
}: HorarioEditorProps) {
  const [semana, setSemana] = useState<Semana>(() =>
    normalizarSemana(inicial)
  );
  const [origen, setOrigen] = useState("");
  const [resultado, setResultado] = useState<GuardarHorariosState | null>(null);
  const [pending, startTransition] = useTransition();

  function actualizarIntervalo(
    dia: number,
    index: number,
    campo: "inicio" | "fin",
    valor: string
  ) {
    setSemana((actual) => ({
      ...actual,
      [dia]: actual[dia].map((intervalo, posicion) =>
        posicion === index ? { ...intervalo, [campo]: valor } : intervalo
      ),
    }));
  }

  function agregarIntervalo(dia: number) {
    setSemana((actual) => ({
      ...actual,
      [dia]: [...actual[dia], { inicio: "09:00", fin: "18:00" }],
    }));
  }

  function quitarIntervalo(dia: number, index: number) {
    setSemana((actual) => ({
      ...actual,
      [dia]: actual[dia].filter((_, posicion) => posicion !== index),
    }));
  }

  function copiarATodosLosDias(dia: number) {
    setSemana((actual) => {
      const copia = clonarIntervalos(actual[dia]);
      const siguiente = semanaVacia();
      for (let destino = 0; destino <= 6; destino += 1) {
        siguiente[destino] = clonarIntervalos(copia);
      }
      return siguiente;
    });
  }

  function copiarDeBarbero(id: string) {
    setOrigen(id);
    if (!id) {
      return;
    }

    setSemana(normalizarSemana(horariosPorBarbero[id]));
  }

  function guardar() {
    setResultado(null);
    startTransition(async () => {
      const dias = Array.from({ length: 7 }, (_, dia) => ({
        diaSemana: dia,
        intervalos: clonarIntervalos(semana[dia]),
      }));

      const response = await guardarHorariosAction(barberoId, dias);
      setResultado(response);
      if (response.ok) {
        toast.success("Horarios guardados.");
        if (response.citasFueraDeHorario) {
          toast.warning(
            `Hay ${response.citasFueraDeHorario} cita(s) fuera del nuevo horario. Revísalas en la agenda.`,
          );
        }
      } else if (response.error) {
        toast.error(response.error);
      }
    });
  }

  const otrosBarberos = barberos.filter((barbero) => barbero.id !== barberoId);

  return (
    <div className="space-y-4">
      {otrosBarberos.length > 0 ? (
        <div className="rounded-lg border p-4">
          <p className="text-sm font-medium">Copiar horario de otro barbero</p>
          <p className="text-sm text-muted-foreground">
            Se reemplaza la semana completa en pantalla. Después guarda los
            cambios.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Select
              value={origen || SIN_ORIGEN}
              onValueChange={(valor) =>
                copiarDeBarbero(valor === SIN_ORIGEN ? "" : valor)
              }
            >
              <SelectTrigger aria-label="Copiar horario de otro barbero">
                <SelectValue placeholder="Elige un barbero" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SIN_ORIGEN}>Elige un barbero</SelectItem>
                {otrosBarberos.map((barbero) => (
                  <SelectItem key={barbero.id} value={barbero.id}>
                    {barbero.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}

      {DIAS_SEMANA.map((dia) => (
        <div key={dia.dia} className="rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{dia.nombre}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => agregarIntervalo(dia.dia)}
              >
                Agregar intervalo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => copiarATodosLosDias(dia.dia)}
              >
                Copiar a todos los días
              </Button>
            </div>
          </div>

          {semana[dia.dia].length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Sin atención este día.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {semana[dia.dia].map((intervalo, index) => (
                <div
                  key={`${dia.dia}-${index}`}
                  className="flex flex-wrap items-end gap-2"
                >
                  <div className="space-y-1">
                    <label
                      htmlFor={`inicio-${dia.dia}-${index}`}
                      className="text-xs text-muted-foreground"
                    >
                      Inicio
                    </label>
                    <TimePicker
                      id={`inicio-${dia.dia}-${index}`}
                      value={intervalo.inicio}
                      pasoMin={pasoAgendaMin}
                      onChange={(valor) =>
                        actualizarIntervalo(dia.dia, index, "inicio", valor)
                      }
                      className="w-36"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`fin-${dia.dia}-${index}`}
                      className="text-xs text-muted-foreground"
                    >
                      Fin
                    </label>
                    <TimePicker
                      id={`fin-${dia.dia}-${index}`}
                      value={intervalo.fin}
                      pasoMin={pasoAgendaMin}
                      onChange={(valor) =>
                        actualizarIntervalo(dia.dia, index, "fin", valor)
                      }
                      className="w-36"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => quitarIntervalo(dia.dia, index)}
                  >
                    Quitar
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {resultado?.error ? (
        <p className="text-sm text-destructive" role="alert">
          {resultado.error}
        </p>
      ) : null}

      {resultado?.ok ? (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Horarios guardados.</p>
          {resultado.citasFueraDeHorario ? (
            <p className="text-sm text-destructive" role="alert">
              Hay {resultado.citasFueraDeHorario} cita(s) futura(s) confirmada(s)
              fuera del nuevo horario. No se cancelaron: revísalas en la agenda.
            </p>
          ) : null}
        </div>
      ) : null}

      <Button type="button" onClick={guardar} disabled={pending}>
        {pending ? "Guardando..." : "Guardar horarios"}
      </Button>
    </div>
  );
}
