import {
  BarChart3,
  PauseCircle,
  Plus,
  Store,
  UserCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/app/_components/empty-state";
import { PageHeader } from "@/app/_components/page-header";
import { Button } from "@/components/ui/button";
import {
  getAdminResumen,
  listBarberiasAdmin,
  type AdminResumen,
} from "@/server/queries/admin";

import { CitasSemanaChart } from "./_components/citas-semana-chart";
import { KpiCard } from "./_components/kpi-card";
import { AdminResumenSkeleton } from "./_components/skeletons";
import { requireAdmin } from "./_lib/require-admin";
import { BarberiaAcciones } from "./barberia-acciones";

export const metadata: Metadata = {
  title: "Administración de la plataforma",
  description: "Crea barberías y gestiona su acceso.",
  robots: { index: false, follow: false },
};

const RESUMEN_VACIO: AdminResumen = {
  totalBarberias: 0,
  activas: 0,
  pendientes: 0,
  suspendidas: 0,
  citasUltimoMes: 0,
  citasPorSemana: [],
};

async function AdminContent() {
  const { usuario, database } = await requireAdmin();
  const [resumen, barberias] = await Promise.all([
    getAdminResumen(usuario.id, database),
    listBarberiasAdmin(usuario.id, database),
  ]);

  const datos = resumen ?? RESUMEN_VACIO;
  const lista = barberias ?? [];

  return (
    <>
      <PageHeader
        title="Barberías"
        description="Crea barberías y gestiona su acceso."
      >
        <Button asChild className="min-h-12 w-full sm:w-auto">
          <Link href="/admin/nueva">
            <Plus aria-hidden="true" />
            Nueva barbería
          </Link>
        </Button>
      </PageHeader>

      <section
        aria-label="Métricas globales de la plataforma"
        className="grid grid-cols-2 gap-3"
      >
        <KpiCard
          label="Barberías activas"
          sublabel="En operación"
          value={datos.activas}
          icon={Store}
          tone="success"
        />
        <KpiCard
          label="Pendientes"
          sublabel="Por activar dueño"
          value={datos.pendientes}
          icon={UserCheck}
          tone="warning"
        />
        <KpiCard
          label="Suspendidas"
          sublabel="Pausadas"
          value={datos.suspendidas}
          icon={PauseCircle}
          tone="danger"
        />
        <KpiCard
          label="Citas último mes"
          sublabel="Conteo agregado"
          value={datos.citasUltimoMes}
          icon={BarChart3}
          tone="accent"
        />
      </section>

      <CitasSemanaChart semanas={datos.citasPorSemana} />

      <section aria-label="Lista de barberías" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Barberías registradas</h2>
          <span className="text-sm tabular-nums text-muted-foreground">
            {datos.totalBarberias} en total
          </span>
        </div>

        {lista.length === 0 ? (
          <EmptyState
            icon={Store}
            title="Aún no hay barberías"
            description="Crea la primera para empezar a operar en la plataforma."
            action={
              <Button asChild>
                <Link href="/admin/nueva">
                  <Plus aria-hidden="true" />
                  Crear la primera
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {lista.map((barberia) => (
              <BarberiaAcciones key={barberia.id} barberia={barberia} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminResumenSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}
