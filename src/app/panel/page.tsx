import {
  Banknote,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Circle,
  CircleCheck,
  Clock,
  LogOut,
  Store,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AnimatedNumber } from "@/app/_components/animated-number";
import { EmptyState } from "@/app/_components/empty-state";
import { Button } from "@/components/ui/button";
import { formatFechaLabel } from "@/lib/agenda";
import { resolverParametrosBarbero } from "@/lib/availability";
import { citaEstadoLabel } from "@/lib/cita-status";
import { primerNombre, saludo } from "@/lib/greeting";
import { hrefAgenda } from "@/lib/navigation";
import { utcToLocal } from "@/lib/time";
import { cn } from "@/lib/utils";
import { esAdminPlataforma } from "@/server/admin";
import type { Database } from "@/server/db";
import { esBarbero, esDueno, puede } from "@/server/permissions";
import type { Barberia } from "@/server/queries/barberias";
import { getInicioResumen } from "@/server/queries/dashboard";
import { listBarberos, listServicios } from "@/server/queries/catalog";
import { getPrimerosPasos } from "@/server/queries/panel";
import type { SessionContext } from "@/server/session";

import { InicioSkeleton } from "./_components/skeletons";
import { requirePanelShell } from "./_lib/require-panel";
import { cerrarSesionAction } from "./actions";
import { CopyLinkButton } from "./copy-link-button";
import { NuevaCitaDialog } from "./agenda/nueva-cita-dialog";

export const metadata: Metadata = {
  title: "Inicio",
  description: "Resumen de tu barbería.",
};

interface EstadoEstilo {
  etiqueta: string;
  badge: string;
  punto: string;
}

function estiloEstado(estado: string | null): EstadoEstilo {
  switch (estado) {
    case "confirmada":
      return {
        etiqueta: "Confirmada",
        badge: "bg-status-confirmed-bg text-status-confirmed",
        punto: "bg-status-confirmed",
      };
    case "completada":
      return {
        etiqueta: "Completada",
        badge: "bg-status-completed-bg text-status-completed",
        punto: "bg-status-completed",
      };
    case "no_asistio":
      return {
        etiqueta: "No asistió",
        badge: "bg-status-noshow-bg text-status-noshow",
        punto: "bg-status-noshow",
      };
    default:
      return {
        etiqueta: citaEstadoLabel(estado),
        badge: "bg-status-cancelled-bg text-status-cancelled",
        punto: "bg-status-cancelled",
      };
  }
}

function SinBarberia() {
  return (
    <main className="panel-theme flex min-h-dvh items-center justify-center bg-background px-4 py-12 text-foreground">
      <article className="flex w-full max-w-md flex-col items-center gap-5 rounded-2xl border border-border bg-card p-6 text-center">
        <div className="flex size-16 items-center justify-center rounded-full border border-brand/60 bg-brand-muted">
          <Store className="size-8 text-brand-bright" aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-lg font-semibold text-balance">
            Tu cuenta aún no tiene una barbería asignada
          </h1>
          <p className="text-sm text-muted-foreground text-pretty">
            Pide al dueño de tu barbería o al administrador de la plataforma que
            te envíe un enlace de invitación para activar tu acceso.
          </p>
        </div>

        <form action={cerrarSesionAction} className="w-full">
          <Button
            type="submit"
            variant="outline"
            className="min-h-11 w-full gap-2"
          >
            <LogOut
              className="size-4 text-status-cancelled"
              aria-hidden="true"
            />
            Salir
          </Button>
        </form>
      </article>
    </main>
  );
}

interface InicioContenidoProps {
  context: SessionContext;
  barberia: Barberia;
  database: Database;
}

async function InicioContenido({
  context,
  barberia,
  database,
}: InicioContenidoProps) {
  const ahora = new Date();
  const esDuenoActual = esDueno(context);
  const esBarberoActual = esBarbero(context);
  const barberoId = esBarberoActual
    ? context.barberoId ?? undefined
    : undefined;

  if (esBarberoActual && !context.barberoId) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Tu usuario todavía no está vinculado a un barbero. Pide al dueño que
        complete tu acceso para ver tu resumen.
      </div>
    );
  }

  const [todosLosBarberos, servicios, resumen, pasos] = await Promise.all([
    listBarberos(barberia.id, database),
    listServicios(barberia.id, database),
    getInicioResumen(
      { barberiaId: barberia.id, timezone: barberia.timezone, barberoId, ahora },
      database
    ),
    esDuenoActual
      ? getPrimerosPasos(barberia.id, database, barberia)
      : Promise.resolve(null),
  ]);

  const barberos = esBarberoActual
    ? todosLosBarberos.filter((barbero) => barbero.id === context.barberoId)
    : todosLosBarberos;
  // Paso resuelto por barbero (solo presentación): rejilla del TimePicker.
  // "Hoy" es `resumen.fechaHoy`, calculado en la zona de la barbería.
  const pasoPorBarbero: Record<string, number> = Object.fromEntries(
    todosLosBarberos.map((barbero) => [
      barbero.id,
      resolverParametrosBarbero(barberia, barbero).pasoMin,
    ]),
  );

  const puedeAgendar = puede(context, "agenda.gestionar", {
    barberiaId: barberia.id,
    barberoId: barberoId ?? context.barberoId,
  });

  const local = utcToLocal(ahora, barberia.timezone);
  const nombre = primerNombre(context.usuario.nombre);
  const proxima = resumen.proximaCita
    ? utcToLocal(new Date(resumen.proximaCita.inicio), barberia.timezone)
    : null;

  const pasosLista = [
    {
      key: "servicios",
      label: "Agregar servicios",
      href: "/panel/servicios",
      done: pasos?.tieneServicios ?? false,
    },
    {
      key: "horarios",
      label: "Configurar horarios",
      href: "/panel/horarios",
      done: pasos?.tieneHorarios ?? false,
    },
    {
      key: "whatsapp",
      label: "Conectar WhatsApp",
      href: "/panel/ajustes",
      done: pasos?.tieneWhatsapp ?? false,
    },
  ];
  const pasosHechos = pasosLista.filter((paso) => paso.done).length;
  const mostrarPasos = esDuenoActual && pasos !== null && !pasos.completo;

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[13px] text-muted-foreground">
            {saludo(local.hora)}, {nombre}
          </p>
          <h1 className="truncate text-xl font-semibold tracking-tight">
            {barberia.nombre}
          </h1>
        </div>
      </header>

      <section aria-label="Accesos rápidos" className="space-y-2">
        {puedeAgendar ? (
          <NuevaCitaDialog
            barberos={barberos.map((barbero) => ({
              id: barbero.id,
              nombre: barbero.nombre,
            }))}
            servicios={servicios.map((servicio) => ({
              id: servicio.id,
              nombre: servicio.nombre,
            }))}
            fecha={resumen.fechaHoy}
            hoy={resumen.fechaHoy}
            pasoPorBarbero={pasoPorBarbero}
            barberoInicial={barberoId}
            triggerSize="lg"
            triggerClassName="min-h-12 w-full"
            triggerIcono
          />
        ) : null}
        <CopyLinkButton
          slug={barberia.slug}
          label="Copiar mi enlace de reservas"
          copiadoLabel="Enlace copiado"
          className="min-h-11 w-full"
          showIcon
        />
      </section>

      <section
        aria-label="Resumen del negocio"
        className="grid grid-cols-2 gap-3"
      >
        <article className="flex min-h-28 flex-col justify-between rounded-2xl border border-border bg-card p-4">
          <header className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <span>Citas de hoy</span>
            <CalendarCheck
              className="size-4 text-brand-bright"
              aria-hidden="true"
            />
          </header>
          <div className="space-y-1">
            <AnimatedNumber
              className="block text-3xl font-bold tracking-tight text-brand-bright tabular-nums"
              value={resumen.citasHoy}
            />
            <p className="text-[11px] text-muted-foreground tabular-nums">
              <AnimatedNumber value={resumen.completadasHoy} /> completadas
            </p>
          </div>
        </article>

        <article className="flex min-h-28 flex-col justify-between rounded-2xl border border-border bg-card p-4">
          <header className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <span>Ingresos hoy</span>
            <Banknote
              className="size-4 text-brand-bright"
              aria-hidden="true"
            />
          </header>
          <div className="space-y-1">
            <AnimatedNumber
              className="block text-3xl font-bold tracking-tight text-brand-bright tabular-nums"
              value={resumen.ingresosHoyCentavos}
              format="mxn"
            />
            <p className="text-[11px] text-muted-foreground">
              Estimado MXN
            </p>
          </div>
        </article>

        <article className="flex min-h-28 flex-col justify-between rounded-2xl border border-border bg-card p-4">
          <header className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <span>Próxima cita</span>
            <Clock className="size-4 text-barber-red" aria-hidden="true" />
          </header>
          <div className="min-w-0 space-y-1">
            {proxima ? (
              <>
                <div className="flex items-center gap-2">
                  <p className="text-xl font-semibold tracking-tight tabular-nums">
                    {proxima.hora}
                  </p>
                  <span
                    className="size-2 shrink-0 rounded-full bg-barber-red"
                    aria-hidden="true"
                  />
                </div>
                <p className="truncate text-[13px] text-muted-foreground">
                  {resumen.proximaCita?.clienteNombre ?? "Cliente"}
                </p>
              </>
            ) : (
              <>
                <p className="text-xl font-semibold tracking-tight">—</p>
                <p className="text-[13px] text-muted-foreground">
                  Sin citas pendientes
                </p>
              </>
            )}
          </div>
        </article>

        <article className="flex min-h-28 flex-col justify-between rounded-2xl border border-border bg-card p-4">
          <header className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
            <span>Esta semana</span>
            <CalendarDays
              className="size-4 text-brand-bright"
              aria-hidden="true"
            />
          </header>
          <div className="space-y-1">
            <AnimatedNumber
              className="block text-3xl font-bold tracking-tight tabular-nums"
              value={resumen.citasSemana}
            />
            <p className="text-[11px] text-muted-foreground">Citas totales</p>
          </div>
        </article>
      </section>

      {mostrarPasos ? (
        <details
          open
          className="group overflow-hidden rounded-2xl border border-border bg-card"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="text-base font-semibold">Primeros pasos</span>
              <span className="inline-flex items-center rounded-full bg-brand-muted px-2 py-0.5 text-[11px] font-medium text-brand-bright tabular-nums">
                {pasosHechos} de {pasosLista.length}
              </span>
            </div>
            <ChevronRight
              className="size-5 text-muted-foreground transition-transform group-open:rotate-90"
              aria-hidden="true"
            />
          </summary>
          <div className="space-y-3 px-4 pb-4">
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-brand"
                style={{
                  width: `${Math.round(
                    (pasosHechos / pasosLista.length) * 100
                  )}%`,
                }}
              />
            </div>
            <ul className="space-y-2">
              {pasosLista.map((paso) => (
                <li key={paso.key}>
                  <Link
                    href={paso.href}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-secondary px-3 py-2 transition-colors hover:bg-accent"
                  >
                    <span className="flex items-center gap-3">
                      {paso.done ? (
                        <CircleCheck
                          className="size-4 shrink-0 text-status-confirmed"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="size-4 shrink-0 text-brand-bright"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={cn(
                          "text-sm",
                          paso.done &&
                            "text-muted-foreground line-through"
                        )}
                      >
                        {paso.label}
                      </span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}

      <section aria-label="Próximas citas" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Próximas citas</h2>
          <Link
            href={hrefAgenda(resumen.fechaHoy, "dia", barberoId)}
            className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-medium text-brand-bright"
          >
            Ver agenda
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {resumen.proximas.length === 0 ? (
          <EmptyState
            icon={CalendarPlus}
            title="No hay citas próximas"
            description="Cuando alguien reserve o agendes una cita, aparecerá aquí."
            action={
              puedeAgendar ? (
                <NuevaCitaDialog
                  barberos={barberos.map((barbero) => ({
                    id: barbero.id,
                    nombre: barbero.nombre,
                  }))}
                  servicios={servicios.map((servicio) => ({
                    id: servicio.id,
                    nombre: servicio.nombre,
                  }))}
                  fecha={resumen.fechaHoy}
                  hoy={resumen.fechaHoy}
                  pasoPorBarbero={pasoPorBarbero}
                  barberoInicial={barberoId}
                  triggerLabel="Nueva cita"
                  triggerVariant="outline"
                  triggerSize="sm"
                  triggerIcono
                />
              ) : (
                <Button asChild variant="outline" size="sm">
                  <Link href={hrefAgenda(resumen.fechaHoy, "dia", barberoId)}>
                    Ver agenda
                  </Link>
                </Button>
              )
            }
          />
        ) : (
          <ul className="space-y-2">
            {resumen.proximas.map((cita) => {
              const inicio = utcToLocal(
                new Date(cita.inicio),
                barberia.timezone
              );
              const estado = estiloEstado(cita.estado);
              const servicioTexto =
                cita.servicios.join(", ") || "Servicio";

              return (
                <li key={cita.id}>
                  <Link
                    href={hrefAgenda(inicio.fecha, "dia", barberoId)}
                    className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:bg-accent"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "shrink-0 text-sm font-semibold tabular-nums",
                          cita.estado === "confirmada"
                            ? "text-brand-bright"
                            : "text-muted-foreground"
                        )}
                      >
                        {inicio.hora}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-semibold">
                          {cita.clienteNombre ?? "Cliente"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {servicioTexto}
                          {cita.barberoNombre
                            ? ` · con ${cita.barberoNombre}`
                            : ""}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatFechaLabel(inicio.fecha)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium",
                        estado.badge
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          estado.punto
                        )}
                        aria-hidden="true"
                      />
                      {estado.etiqueta}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

async function InicioContent() {
  const { usuario, context, barberia, database } = await requirePanelShell();

  if (!context) {
    if (await esAdminPlataforma(usuario.id, database)) {
      redirect("/admin");
    }
    return <SinBarberia />;
  }

  if (!barberia) {
    return <SinBarberia />;
  }

  return (
    <InicioContenido
      context={context}
      barberia={barberia}
      database={database}
    />
  );
}

export default function PanelPage() {
  return (
    <Suspense fallback={<InicioSkeleton />}>
      <InicioContent />
    </Suspense>
  );
}
