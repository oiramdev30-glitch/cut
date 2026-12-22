import { CalendarOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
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
import { formatFechaCorta, formatFechaLabel, mondayOfWeek } from "@/lib/agenda";
import { resolverParametrosBarbero } from "@/lib/availability";
import { hrefAgenda, type AgendaVista } from "@/lib/navigation";
import { addDaysToDateString, utcToLocal } from "@/lib/time";
import { cn } from "@/lib/utils";
import { esBarbero, puede } from "@/server/permissions";
import {
  getAgendaDia,
  getAgendaSemana,
  listBloqueosProximos,
} from "@/server/queries/agenda";
import { listBarberos, listServicios } from "@/server/queries/catalog";
import { getProgresosLealtad } from "@/server/queries/lealtad";
import { getPrimerosPasos } from "@/server/queries/panel";
import { dateSchema } from "@/server/validation";

import { PanelPageHeader } from "../_components/page-header";
import { AgendaSkeleton } from "../_components/skeletons";
import { requirePanel } from "../_lib/require-panel";
import { CopyLinkButton } from "../copy-link-button";
import { AgendaToolbar } from "./agenda-toolbar";
import { BloqueoDialog } from "./bloqueo-dialog";
import { BloqueoLista } from "./bloqueo-lista";
import { CitaDetalle } from "./cita-detalle";
import { CitaManualForm } from "./cita-manual-form";
import { NuevaCitaDialog } from "./nueva-cita-dialog";

export const metadata: Metadata = {
  title: "Agenda",
  description: "Revisa y administra las citas de tu barbería.",
};

interface PageProps {
  searchParams: Promise<{
    fecha?: string | string[];
    vista?: string | string[];
    barbero?: string | string[];
    creada?: string | string[];
  }>;
}

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function AgendaContent({ searchParams }: PageProps) {
  await connection();

  const { barberia, database, context } = await requirePanel();
  const params = await searchParams;

  const hoy = utcToLocal(new Date(), barberia.timezone).fecha;

  const fechaParam = single(params.fecha);
  const fechaParsed = fechaParam ? dateSchema.safeParse(fechaParam) : null;
  const fecha = fechaParsed?.success ? fechaParsed.data : hoy;

  const vista: AgendaVista =
    single(params.vista) === "semana" ? "semana" : "dia";

  const fechaBase = vista === "semana" ? mondayOfWeek(fecha) : fecha;
  const paso = vista === "semana" ? 7 : 1;
  const anterior = addDaysToDateString(fechaBase, -paso);
  const siguiente = addDaysToDateString(fechaBase, paso);

  const esBarberoActual = esBarbero(context);
  const todosLosBarberos = await listBarberos(barberia.id, database);
  const barberos = esBarberoActual
    ? todosLosBarberos.filter(
        (barbero) => barbero.id === context.barberoId
      )
    : todosLosBarberos;
  const servicios = await listServicios(barberia.id, database);
  const pasos = await getPrimerosPasos(barberia.id, database, barberia);

  const barberoParam = single(params.barbero);
  const barberoId = esBarberoActual
    ? context.barberoId ?? undefined
    : barberos.some((barbero) => barbero.id === barberoParam)
      ? barberoParam
      : undefined;
  const barberoNombre = barberoId
    ? barberos.find((barbero) => barbero.id === barberoId)?.nombre ?? null
    : null;

  const puedeEditar = puede(context, "agenda.gestionar", {
    barberiaId: barberia.id,
    barberoId: barberoId ?? context.barberoId,
  });
  const creada = single(params.creada);
  const recienCreada = creada === barberia.slug;

  const barberosOpciones = barberos.map((barbero) => ({
    id: barbero.id,
    nombre: barbero.nombre,
  }));
  const serviciosOpciones = servicios.map((servicio) => ({
    id: servicio.id,
    nombre: servicio.nombre,
  }));
  // Paso resuelto por barbero (solo presentación): rejilla del TimePicker.
  const pasoPorBarbero: Record<string, number> = Object.fromEntries(
    todosLosBarberos.map((barbero) => [
      barbero.id,
      resolverParametrosBarbero(barberia, barbero).pasoMin,
    ]),
  );

  const ahora = new Date();
  const mostrarPrimerosPasos =
    !esBarberoActual && (recienCreada || (pasos !== null && !pasos.completo));
  const bloqueosProximos = (
    await listBloqueosProximos(barberia.id, ahora, database)
  ).filter(
    (bloqueo) =>
      !esBarberoActual ||
      bloqueo.barberoId === null ||
      bloqueo.barberoId === context.barberoId
  );

  return (
    <>
      <PanelPageHeader
        title="Agenda"
        description="Revisa y administra las citas de tu barbería."
      />

      {recienCreada ? (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>Tu barbería está lista</CardTitle>
            <CardDescription>
              Comparte este enlace con tus clientes para que reserven en línea.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="rounded-md bg-muted px-3 py-2 text-sm font-medium break-all">
              /{barberia.slug}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href={`/${barberia.slug}`} target="_blank">
                  Abrir página pública
                </Link>
              </Button>
              <CopyLinkButton slug={barberia.slug} />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {mostrarPrimerosPasos && !recienCreada ? (
        <Card>
          <CardHeader>
            <CardTitle>Primeros pasos</CardTitle>
            <CardDescription>
              Completa estos pasos para que tu página esté lista para reservar.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {pasos && !pasos.tieneServicios ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/panel/servicios">Agregar servicios</Link>
              </Button>
            ) : null}
            {pasos && !pasos.tieneHorarios ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/panel/horarios">Definir horarios</Link>
              </Button>
            ) : null}
            {pasos && !pasos.tieneWhatsapp ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/panel/ajustes">Configurar WhatsApp</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <AgendaToolbar
        fecha={fecha}
        vista={vista}
        barberoId={barberoId}
        anterior={anterior}
        siguiente={siguiente}
        hoy={hoy}
        barberos={barberosOpciones}
        barberoFijo={esBarberoActual}
      />

      {vista === "dia" ? (
        <DiaView
          fecha={fecha}
          hoy={hoy}
          pasoMin={barberia.pasoAgendaMin}
          pasoPorBarbero={pasoPorBarbero}
          barberoId={barberoId}
          barberoNombre={barberoNombre}
          barberiaId={barberia.id}
          barberiaNombre={barberia.nombre}
          database={database}
          puedeEditar={puedeEditar}
          barberosOpciones={barberosOpciones}
          serviciosOpciones={serviciosOpciones}
          ahora={ahora}
        />
      ) : (
        <SemanaView
          fecha={fecha}
          hoy={hoy}
          pasoPorBarbero={pasoPorBarbero}
          barberoId={barberoId}
          barberiaId={barberia.id}
          barberiaNombre={barberia.nombre}
          database={database}
          puedeEditar={puedeEditar}
          barberosOpciones={barberosOpciones}
          ahora={ahora}
        />
      )}

      {puedeEditar && vista === "dia" ? (
        <div className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-20 md:hidden">
          <NuevaCitaDialog
            barberos={barberosOpciones}
            servicios={serviciosOpciones}
            fecha={fecha}
            hoy={hoy}
            pasoPorBarbero={pasoPorBarbero}
            barberoInicial={barberoId}
            triggerSize="lg"
            triggerClassName="rounded-full shadow-lg"
          />
        </div>
      ) : null}

      {bloqueosProximos.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Próximos bloqueos</CardTitle>
            <CardDescription>
              Bloqueos de hoy en adelante para todos los barberos o uno en
              específico.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BloqueoLista
              bloqueos={bloqueosProximos.slice(0, 5)}
              timezone={barberia.timezone}
              puedeEditar={puedeEditar}
            />
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}

interface DiaViewProps {
  fecha: string;
  hoy: string;
  pasoMin: number;
  pasoPorBarbero: Record<string, number>;
  barberoId?: string;
  barberoNombre: string | null;
  barberiaId: string;
  barberiaNombre: string;
  database: Parameters<typeof getAgendaDia>[1];
  puedeEditar: boolean;
  barberosOpciones: { id: string; nombre: string }[];
  serviciosOpciones: { id: string; nombre: string }[];
  ahora: Date;
}

async function DiaView({
  fecha,
  hoy,
  pasoMin,
  pasoPorBarbero,
  barberoId,
  barberoNombre,
  barberiaId,
  barberiaNombre,
  database,
  puedeEditar,
  barberosOpciones,
  serviciosOpciones,
  ahora,
}: DiaViewProps) {
  const agenda = await getAgendaDia(
    { barberiaId, date: fecha, barberoId },
    database
  );

  if (!agenda) {
    notFound();
  }

  const progresosLealtad = await getProgresosLealtad(
    barberiaId,
    agenda.citas.flatMap((cita) => (cita.clienteId ? [cita.clienteId] : [])),
    database,
  ).catch(() => null);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="capitalize">
              {formatFechaLabel(fecha)}
            </CardTitle>
            <CardDescription>
              {barberoNombre ?? "Todos los barberos"} · {agenda.citas.length}{" "}
              cita(s)
            </CardDescription>
          </div>
          {puedeEditar ? (
            <div className="flex flex-wrap gap-2">
              <NuevaCitaDialog
                barberos={barberosOpciones}
                servicios={serviciosOpciones}
                fecha={fecha}
                hoy={hoy}
                pasoPorBarbero={pasoPorBarbero}
                barberoInicial={barberoId}
                triggerClassName="hidden md:inline-flex"
              />
              <BloqueoDialog
                barberos={barberosOpciones}
                fecha={fecha}
                timezone={agenda.timezone}
                hoy={hoy}
                pasoMin={pasoMin}
              />
            </div>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {agenda.bloqueos.length > 0 ? (
          <div className="space-y-2">
            <h2 className="text-sm font-medium">Bloqueos</h2>
            <BloqueoLista
              bloqueos={agenda.bloqueos}
              timezone={agenda.timezone}
              puedeEditar={puedeEditar}
            />
          </div>
        ) : null}

        {agenda.citas.length === 0 ? (
          <div className="space-y-3">
            <EmptyState
              icon={CalendarOff}
              title="No hay citas para este día"
              description="Agenda una cita manual o espera una reserva en línea."
            />
            {puedeEditar ? (
              <div className="rounded-lg border p-3">
                <p className="mb-3 text-sm font-medium">Agendar cita manual</p>
                <CitaManualForm
                  barberos={barberosOpciones}
                  servicios={serviciosOpciones}
                  fecha={fecha}
                  hoy={hoy}
                  pasoPorBarbero={pasoPorBarbero}
                  barberoInicial={barberoId}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2">
            {agenda.citas.map((cita) => (
              <CitaDetalle
                key={cita.id}
                cita={cita}
                timezone={agenda.timezone}
                fechaDia={fecha}
                hoy={hoy}
                pasoPorBarbero={pasoPorBarbero}
                lealtad={
                  progresosLealtad && cita.clienteId
                    ? {
                        ...(progresosLealtad.porCliente[cita.clienteId] ?? {
                          sellosSinCanjear: 0,
                          metaCortes: 0,
                          listoParaCanje: false,
                          faltan: 0,
                        }),
                        premioTexto: progresosLealtad.premioTexto,
                      }
                    : null
                }
                barberiaNombre={barberiaNombre}
                puedeEditar={puedeEditar}
                iniciada={new Date(cita.inicio).getTime() <= ahora.getTime()}
                barberos={barberosOpciones}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface SemanaViewProps {
  fecha: string;
  hoy: string;
  pasoPorBarbero: Record<string, number>;
  barberoId?: string;
  barberiaId: string;
  barberiaNombre: string;
  database: Parameters<typeof getAgendaSemana>[1];
  puedeEditar: boolean;
  barberosOpciones: { id: string; nombre: string }[];
  ahora: Date;
}

async function SemanaView({
  fecha,
  hoy,
  pasoPorBarbero,
  barberoId,
  barberiaId,
  barberiaNombre,
  database,
  puedeEditar,
  barberosOpciones,
  ahora,
}: SemanaViewProps) {
  const semana = await getAgendaSemana(
    { barberiaId, fechaInicio: fecha, barberoId },
    database
  );

  if (!semana) {
    notFound();
  }

  const progresosLealtad = await getProgresosLealtad(
    barberiaId,
    semana.dias.flatMap((dia) =>
      dia.citas.flatMap((cita) => (cita.clienteId ? [cita.clienteId] : [])),
    ),
    database,
  ).catch(() => null);

  return (
    <Card>
      <CardHeader>
        <div className="space-y-1">
          <CardTitle>Semana</CardTitle>
          <CardDescription>
            Desde el {formatFechaLabel(semana.fechaInicio)}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {semana.dias.map((dia) => {
            const etiqueta = formatFechaCorta(dia.date);
            const esHoy = dia.date === hoy;

            return (
              <div
                key={dia.date}
                className={cn(
                  "space-y-2 rounded-lg border p-3",
                  esHoy ? "border-primary/50 bg-accent/30" : "bg-card"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium capitalize">
                      {etiqueta.weekday} {etiqueta.day} {etiqueta.month}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {dia.citas.length} cita(s)
                      {dia.bloqueos.length > 0
                        ? ` · ${dia.bloqueos.length} bloqueo(s)`
                        : ""}
                    </p>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={hrefAgenda(dia.date, "dia", barberoId)}>
                      Ver
                    </Link>
                  </Button>
                </div>

                {dia.citas.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sin citas.</p>
                ) : (
                  <div className="space-y-1">
                    {dia.citas.map((cita) => (
                      <CitaDetalle
                        key={cita.id}
                        cita={cita}
                        timezone={semana.timezone}
                        fechaDia={dia.date}
                        hoy={hoy}
                        pasoPorBarbero={pasoPorBarbero}
                        lealtad={
                          progresosLealtad && cita.clienteId
                            ? {
                                ...(progresosLealtad.porCliente[
                                  cita.clienteId
                                ] ?? {
                                  sellosSinCanjear: 0,
                                  metaCortes: 0,
                                  listoParaCanje: false,
                                  faltan: 0,
                                }),
                                premioTexto: progresosLealtad.premioTexto,
                              }
                            : null
                        }
                        barberiaNombre={barberiaNombre}
                        puedeEditar={puedeEditar}
                        iniciada={
                          new Date(cita.inicio).getTime() <= ahora.getTime()
                        }
                        barberos={barberosOpciones}
                        compacto
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export default function AgendaPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<AgendaSkeleton />}>
      <AgendaContent searchParams={searchParams} />
    </Suspense>
  );
}
