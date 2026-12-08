import { Clock, Scissors } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { EmptyState } from "@/app/_components/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatMxn } from "@/lib/format";
import { listServiciosPanel } from "@/server/queries/panel";

import { PanelPageHeader } from "../_components/page-header";
import { ServiciosSkeleton } from "../_components/skeletons";
import { requireDuenoPanel } from "../_lib/require-panel";
import { ServicioAcciones } from "./servicio-acciones";
import { ServicioForm } from "./servicio-form";

export const metadata: Metadata = {
  title: "Servicios",
  description: "Administra los servicios de tu barbería.",
};

async function ServiciosContent() {
  const { barberia, database } = await requireDuenoPanel();
  const servicios = await listServiciosPanel(barberia.id, database);
  const activos = servicios.filter((servicio) => !servicio.archivedAt);
  const archivados = servicios.filter((servicio) => servicio.archivedAt);

  return (
    <>
      <PanelPageHeader
        title="Servicios"
        description="Administra el catálogo y los precios de tu barbería."
      />

      <Card>
        <CardHeader>
          <CardTitle>Nuevo servicio</CardTitle>
          <CardDescription>
            La duración debe ser múltiplo del paso de agenda (
            {barberia.pasoAgendaMin} min). Los servicios nuevos se asignan
            automáticamente a los barberos activos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ServicioForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Servicios activos</CardTitle>
          <CardDescription>
            Cambiar el precio o la duración no modifica las citas ya agendadas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {activos.length === 0 ? (
            <EmptyState
              icon={Scissors}
              title="Aún no tienes servicios"
              description="Agrega el primero en el formulario de arriba para que tus clientes puedan reservar."
            />
          ) : (
            activos.map((servicio) => (
              <div
                key={servicio.id}
                className="rounded-xl border border-border bg-secondary/40 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="font-semibold">{servicio.nombre}</p>
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="size-3.5" aria-hidden="true" />
                        {servicio.duracionMin} min
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-brand-bright tabular-nums">
                        {formatMxn(servicio.precioCentavos)}
                      </span>
                    </p>
                  </div>
                  <span
                    className={
                      servicio.activo
                        ? "inline-flex shrink-0 items-center rounded-full bg-status-confirmed-bg px-2 py-1 text-[11px] font-medium text-status-confirmed"
                        : "inline-flex shrink-0 items-center rounded-full bg-status-completed-bg px-2 py-1 text-[11px] font-medium text-status-completed"
                    }
                  >
                    {servicio.activo ? "Activo" : "Inactivo"}
                  </span>
                </div>
                <div className="mt-3">
                  <ServicioAcciones
                    servicioId={servicio.id}
                    activo={servicio.activo}
                    archivado={false}
                  />
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-muted-foreground">
                    Editar servicio
                  </summary>
                  <div className="pt-4">
                    <ServicioForm servicio={servicio} />
                  </div>
                </details>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Archivados</CardTitle>
          <CardDescription>
            Los servicios archivados no se muestran en el catálogo público.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {archivados.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay servicios archivados.
            </p>
          ) : (
            archivados.map((servicio) => (
              <div
                key={servicio.id}
                className="rounded-lg border p-4"
              >
                <p className="font-medium">{servicio.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {servicio.duracionMin} min ·{" "}
                  {formatMxn(servicio.precioCentavos)}
                </p>
                <div className="mt-3">
                  <ServicioAcciones
                    servicioId={servicio.id}
                    activo={servicio.activo}
                    archivado
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </>
  );
}

export default function ServiciosPage() {
  return (
    <Suspense fallback={<ServiciosSkeleton />}>
      <ServiciosContent />
    </Suspense>
  );
}
