import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listInvitacionesPendientes } from "@/server/queries/invitaciones";
import {
  listAsignacionesBarbero,
  listBarberosPanel,
  listServiciosPanel,
} from "@/server/queries/panel";

import { PanelPageHeader } from "../_components/page-header";
import { PanelShell } from "../_components/panel-shell";
import { requireDuenoPanel } from "../_lib/require-panel";
import { AsignacionForm } from "./asignacion-form";
import { BarberoAcciones } from "./barbero-acciones";
import { BarberoForm } from "./barbero-form";
import { InvitacionBarbero } from "./invitacion-barbero";

export const metadata: Metadata = {
  title: "Barberos",
  description: "Administra los barberos de tu barbería.",
};

function BarberosSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-48 animate-pulse rounded-xl border bg-card" />
      <div className="h-32 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

async function BarberosContent() {
  const { usuario, barberia, database } = await requireDuenoPanel();
  const [barberos, servicios, invitaciones] = await Promise.all([
    listBarberosPanel(barberia.id, database),
    listServiciosPanel(barberia.id, database),
    listInvitacionesPendientes(barberia.id, new Date(), database),
  ]);

  const serviciosActivos = servicios.filter(
    (servicio) => servicio.activo && !servicio.archivedAt
  );
  const activos = barberos.filter((barbero) => !barbero.archivedAt);
  const archivados = barberos.filter((barbero) => barbero.archivedAt);

  const asignacionesPorBarbero = await Promise.all(
    activos.map(async (barbero) => ({
      barberoId: barbero.id,
      asignaciones: await listAsignacionesBarbero(
        barberia.id,
        barbero.id,
        database
      ),
    }))
  );

  const asignacionesMap = new Map(
    asignacionesPorBarbero.map((item) => [item.barberoId, item.asignaciones])
  );

  const invitacionesPorBarbero = new Map(
    barberos.map((barbero) => [
      barbero.id,
      invitaciones.filter((invitacion) => invitacion.barberoId === barbero.id),
    ])
  );

  return (
    <PanelShell
      slug={barberia.slug}
      esDueno
      barberiaNombre={barberia.nombre}
      usuarioEmail={usuario.email}
    >
      <PanelPageHeader
        title="Barberos"
        description="Administra tu equipo, sus servicios y sus accesos."
      />

      <Card>
        <CardHeader>
          <CardTitle>Nuevo barbero</CardTitle>
          <CardDescription>
            Después de crearlo podrás asignarle servicios y horarios.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BarberoForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Barberos</CardTitle>
          <CardDescription>
            Debe quedar al menos un barbero activo. No puedes desactivar a
            alguien con citas futuras confirmadas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {activos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aún no tienes barberos.
            </p>
          ) : (
            activos.map((barbero) => (
              <div key={barbero.id} className="rounded-lg border p-4">
                <p className="font-medium">{barbero.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {barbero.activo ? "Activo" : "Inactivo"} · Orden{" "}
                  {barbero.orden}
                </p>
                <div className="mt-3">
                  <BarberoAcciones
                    barberoId={barbero.id}
                    activo={barbero.activo}
                    archivado={false}
                  />
                </div>

                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-muted-foreground">
                    Editar barbero
                  </summary>
                  <div className="pt-4">
                    <BarberoForm barbero={barbero} />
                  </div>
                </details>

                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-muted-foreground">
                    Servicios asignados
                  </summary>
                  <div className="pt-4">
                    <AsignacionForm
                      barberoId={barbero.id}
                      servicios={serviciosActivos}
                      asignaciones={
                        asignacionesMap.get(barbero.id) ?? {}
                      }
                    />
                  </div>
                </details>

                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-muted-foreground">
                    Acceso del barbero
                    {barbero.usuarioId ? " (vinculado)" : ""}
                  </summary>
                  <div className="pt-4">
                    <InvitacionBarbero
                      barberoId={barbero.id}
                      usuarioId={barbero.usuarioId}
                      invitaciones={
                        invitacionesPorBarbero.get(barbero.id) ?? []
                      }
                    />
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
            Los barberos archivados no aparecen en la página pública.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {archivados.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay barberos archivados.
            </p>
          ) : (
            archivados.map((barbero) => (
              <div key={barbero.id} className="rounded-lg border p-4">
                <p className="font-medium">{barbero.nombre}</p>
                <div className="mt-3">
                  <BarberoAcciones
                    barberoId={barbero.id}
                    activo={barbero.activo}
                    archivado
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PanelShell>
  );
}

export default function BarberosPage() {
  return (
    <Suspense fallback={<BarberosSkeleton />}>
      <BarberosContent />
    </Suspense>
  );
}
