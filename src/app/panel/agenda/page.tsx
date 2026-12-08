import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { formatFechaCorta, formatFechaLabel } from "@/lib/agenda";
import { addDaysToDateString, utcToLocal } from "@/lib/time";
import { cn } from "@/lib/utils";
import { esBarbero, esDueno, puede } from "@/server/permissions";
import {
  getAgendaDia,
  getAgendaSemana,
  listBloqueosProximos,
} from "@/server/queries/agenda";
import { listBarberos, listServicios } from "@/server/queries/catalog";
import { getPrimerosPasos } from "@/server/queries/panel";
import { dateSchema } from "@/server/validation";

import { PanelShell } from "../_components/panel-shell";
import { requirePanel } from "../_lib/require-panel";
import { CopyLinkButton } from "../copy-link-button";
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

type Vista = "dia" | "semana";

function AgendaSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-40 animate-pulse rounded-xl border bg-card" />
      <div className="h-64 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function hrefAgenda(
  fecha: string,
  vista: Vista,
  barberoId?: string
): string {
  const params = new URLSearchParams({ fecha, vista });
  if (barberoId) {
    params.set("barbero", barberoId);
  }
  return `/panel/agenda?${params.toString()}`;
}

async function AgendaContent({ searchParams }: PageProps) {
  await connection();

  const { usuario, barberia, database, context } = await requirePanel();
  const params = await searchParams;

  const hoy = utcToLocal(new Date(), barberia.timezone).fecha;

  const fechaParam = single(params.fecha);
  const fechaParsed = fechaParam ? dateSchema.safeParse(fechaParam) : null;
  const fecha = fechaParsed?.success ? fechaParsed.data : hoy;

  const vista: Vista = single(params.vista) === "semana" ? "semana" : "dia";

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
    <PanelShell
      active="agenda"
      esDueno={esDueno(context)}
      barberiaNombre={barberia.nombre}
      usuarioEmail={usuario.email}
    >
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

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>Agenda</CardTitle>
              <CardDescription>
                {barberoNombre ?? "Todos los barberos"}
              </CardDescription>
            </div>
            <div className="inline-flex rounded-md border bg-card p-1">
              <Link
                href={hrefAgenda(fecha, "dia", barberoId)}
                aria-current={vista === "dia" ? "page" : undefined}
                className={cn(
                  "rounded px-3 py-1 text-sm transition-colors",
                  vista === "dia"
                    ? "bg-accent font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Día
              </Link>
              <Link
                href={hrefAgenda(fecha, "semana", barberoId)}
                aria-current={vista === "semana" ? "page" : undefined}
                className={cn(
                  "rounded px-3 py-1 text-sm transition-colors",
                  vista === "semana"
                    ? "bg-accent font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Semana
              </Link>
            </div>
          </div>

          <form
            method="get"
            action="/panel/agenda"
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="vista" value={vista} />
            <div className="space-y-1">
              <Label htmlFor="agenda-fecha">Fecha</Label>
              <Input
                id="agenda-fecha"
                type="date"
                name="fecha"
                defaultValue={fecha}
                className="w-auto"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="agenda-barbero">Barbero</Label>
              <Select
                id="agenda-barbero"
                name="barbero"
                defaultValue={barberoId ?? ""}
                className="w-auto"
              >
                <option value="">Todos</option>
                {barberosOpciones.map((barbero) => (
                  <option key={barbero.id} value={barbero.id}>
                    {barbero.nombre}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" size="sm" variant="outline">
              Aplicar
            </Button>
          </form>
        </CardHeader>
      </Card>

      {vista === "dia" ? (
        <DiaView
          fecha={fecha}
          hoy={hoy}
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
          barberoId={barberoId}
          barberiaId={barberia.id}
          barberiaNombre={barberia.nombre}
          database={database}
          puedeEditar={puedeEditar}
          barberosOpciones={barberosOpciones}
          ahora={ahora}
        />
      )}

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
    </PanelShell>
  );
}

interface DiaViewProps {
  fecha: string;
  hoy: string;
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

  const anterior = addDaysToDateString(fecha, -1);
  const siguiente = addDaysToDateString(fecha, 1);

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
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={hrefAgenda(anterior, "dia", barberoId)}>
                Día anterior
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={hrefAgenda(siguiente, "dia", barberoId)}>
                Día siguiente
              </Link>
            </Button>
            {puedeEditar ? (
              <>
                <NuevaCitaDialog
                  barberos={barberosOpciones}
                  servicios={serviciosOpciones}
                  fecha={fecha}
                  barberoInicial={barberoId}
                />
                <BloqueoDialog
                  barberos={barberosOpciones}
                  fecha={fecha}
                  timezone={agenda.timezone}
                />
              </>
            ) : null}
          </div>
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
            <p className="text-sm text-muted-foreground">
              No hay citas para este día.
            </p>
            {puedeEditar ? (
              <div className="rounded-lg border p-3">
                <p className="mb-3 text-sm font-medium">Agendar cita manual</p>
                <CitaManualForm
                  barberos={barberosOpciones}
                  servicios={serviciosOpciones}
                  fecha={fecha}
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

  const anterior = addDaysToDateString(semana.fechaInicio, -7);
  const siguiente = addDaysToDateString(semana.fechaInicio, 7);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Semana</CardTitle>
            <CardDescription>
              Desde el {formatFechaLabel(semana.fechaInicio)}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={hrefAgenda(anterior, "semana", barberoId)}>
                Semana anterior
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={hrefAgenda(siguiente, "semana", barberoId)}>
                Semana siguiente
              </Link>
            </Button>
          </div>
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
