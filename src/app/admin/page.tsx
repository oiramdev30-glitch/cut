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

import { Button } from "@/components/ui/button";
import {
  getAdminResumen,
  listBarberiasAdmin,
  type AdminResumen,
} from "@/server/queries/admin";

import { AdminShell } from "./_components/admin-shell";
import { CitasSemanaChart } from "./_components/citas-semana-chart";
import { KpiCard } from "./_components/kpi-card";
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

function AdminSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-xl border bg-card" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-28 animate-pulse rounded-2xl border bg-card" />
        <div className="h-28 animate-pulse rounded-2xl border bg-card" />
        <div className="h-28 animate-pulse rounded-2xl border bg-card" />
        <div className="h-28 animate-pulse rounded-2xl border bg-card" />
      </div>
      <div className="h-52 animate-pulse rounded-2xl border bg-card" />
      <div className="h-40 animate-pulse rounded-2xl border bg-card" />
    </div>
  );
}

async function AdminContent() {
  const { usuario, database, tienePanel } = await requireAdmin();
  const [resumen, barberias] = await Promise.all([
    getAdminResumen(usuario.id, database),
    listBarberiasAdmin(usuario.id, database),
  ]);

  const datos = resumen ?? RESUMEN_VACIO;
  const lista = barberias ?? [];

  return (
    <AdminShell usuarioEmail={usuario.email} tienePanel={tienePanel}>
      <Button asChild className="min-h-12 w-full sm:w-auto">
        <Link href="/admin/nueva">
          <Plus aria-hidden="true" />
          Nueva barbería
        </Link>
      </Button>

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
          <div className="rounded-2xl border border-dashed border-border p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Aún no hay barberías. Crea la primera para empezar.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {lista.map((barberia) => (
              <BarberiaAcciones key={barberia.id} barberia={barberia} />
            ))}
          </div>
        )}
      </section>
    </AdminShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}
