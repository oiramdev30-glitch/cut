import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/app/_components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { resolverParametrosBarbero } from "@/lib/availability";
import type { Intervalo } from "@/lib/schedule";
import { esBarbero as esBarberoContexto } from "@/server/permissions";
import { listBarberosPanel, listHorariosBarberia } from "@/server/queries/panel";

import { PanelPageHeader } from "../_components/page-header";
import { HorariosSkeleton } from "../_components/skeletons";
import { requirePanel } from "../_lib/require-panel";
import { HorarioEditor } from "./horario-editor";

export const metadata: Metadata = {
  title: "Horarios",
  description: "Define los horarios de atención de tus barberos.",
};

interface PageProps {
  searchParams: Promise<{ barbero?: string | string[] }>;
}

type Semana = Record<number, Intervalo[]>;

function semanaVacia(): Semana {
  const semana: Semana = {};
  for (let dia = 0; dia <= 6; dia += 1) {
    semana[dia] = [];
  }
  return semana;
}

async function HorariosContent({ searchParams }: PageProps) {
  const { barberia, database, context } = await requirePanel();
  const esBarberoActual = esBarberoContexto(context);
  const [barberos, horarios] = await Promise.all([
    listBarberosPanel(barberia.id, database),
    listHorariosBarberia(barberia.id, database),
  ]);

  const barberosDisponibles = barberos.filter((barbero) =>
    esBarberoActual ? barbero.id === context.barberoId : !barbero.archivedAt
  );

  const params = await searchParams;
  const solicitado = Array.isArray(params.barbero)
    ? params.barbero[0]
    : params.barbero;

  const seleccionado = barberosDisponibles.find(
    (barbero) => barbero.id === solicitado
  );
  const barberoActual = seleccionado ?? barberosDisponibles[0] ?? null;
  const parametrosActuales = barberoActual
    ? resolverParametrosBarbero(barberia, barberoActual)
    : null;

  const horariosPorBarbero: Record<string, Semana> = {};

  for (const barbero of barberosDisponibles) {
    horariosPorBarbero[barbero.id] = semanaVacia();
  }

  for (const horario of horarios) {
    if (!horario.barberoId) {
      continue;
    }

    const semana = horariosPorBarbero[horario.barberoId];
    if (!semana) {
      continue;
    }

    semana[horario.diaSemana].push({
      inicio: horario.horaInicio,
      fin: horario.horaFin,
    });
  }

  return (
    <>
      <PanelPageHeader
        title="Horarios"
        description="Define los días y horas de atención de cada barbero."
      />

      {barberosDisponibles.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Sin barberos"
          description={
            esBarberoActual
              ? "Tu usuario todavía no está vinculado a un barbero."
              : "Agrega al menos un barbero para configurar horarios."
          }
          action={
            esBarberoActual ? undefined : (
              <Button asChild>
                <Link href="/panel/barberos">Ir a barberos</Link>
              </Button>
            )
          }
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Barbero</CardTitle>
              <CardDescription>
                Elige a quién le configurarás los horarios.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {barberosDisponibles.map((barbero) => (
                  <Button
                    key={barbero.id}
                    asChild
                    variant={
                      barbero.id === barberoActual?.id ? "default" : "outline"
                    }
                    size="sm"
                  >
                    <Link href={`/panel/horarios?barbero=${barbero.id}`}>
                      {barbero.nombre}
                    </Link>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {barberoActual && parametrosActuales ? (
            <Card>
              <CardHeader>
                <CardTitle>Horario de {barberoActual.nombre}</CardTitle>
                <CardDescription>
                  Los intervalos deben estar alineados al paso de agenda (
                  {parametrosActuales.pasoMin} min) y no pueden traslaparse.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <HorarioEditor
                  key={barberoActual.id}
                  barberoId={barberoActual.id}
                  pasoAgendaMin={parametrosActuales.pasoMin}
                  inicial={
                    horariosPorBarbero[barberoActual.id] ?? semanaVacia()
                  }
                  barberos={barberosDisponibles.map((barbero) => ({
                    id: barbero.id,
                    nombre: barbero.nombre,
                  }))}
                  horariosPorBarbero={horariosPorBarbero}
                />
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </>
  );
}

export default function HorariosPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<HorariosSkeleton />}>
      <HorariosContent searchParams={searchParams} />
    </Suspense>
  );
}
