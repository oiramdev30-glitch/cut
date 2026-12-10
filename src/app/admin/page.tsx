import {
  Activity,
  BarChart3,
  CalendarX2,
  Clock,
  PauseCircle,
  Plus,
  Search,
  Store,
  UserCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/app/_components/empty-state";
import { PageHeader } from "@/app/_components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buscarBarberiasAdmin,
  getAdminAlertas,
  getAdminResumen,
  type AdminBarberiaFiltros,
  type AdminResumen,
  type FiltroEstadoBarberia,
  type PlanSuscripcion,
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

const ESTADOS: { value: FiltroEstadoBarberia; label: string }[] = [
  { value: "activa", label: "Activas" },
  { value: "pendiente", label: "Pendientes" },
  { value: "suspendida", label: "Suspendidas" },
];

const PLANES: { value: PlanSuscripcion; label: string }[] = [
  { value: "prueba", label: "Prueba" },
  { value: "basico", label: "Básico" },
  { value: "pro", label: "Pro" },
];

type VistaFiltro = "vencidas" | "porVencer" | "inactivas";

const VISTAS: { value: VistaFiltro; label: string }[] = [
  { value: "porVencer", label: "Vencen en 7 días" },
  { value: "vencidas", label: "Vencidas" },
  { value: "inactivas", label: "Inactivas (14 días)" },
];

type SearchParams = Record<string, string | string[] | undefined>;

function primerValor(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

function leerFiltros(searchParams: SearchParams): {
  filtros: AdminBarberiaFiltros;
  texto: string;
  estado: string;
  plan: string;
  vista: string;
} {
  const texto = primerValor(searchParams.q).trim();
  const estadoParam = primerValor(searchParams.estado);
  const planParam = primerValor(searchParams.plan);
  const vistaParam = primerValor(searchParams.vista);
  const pageParam = Number.parseInt(primerValor(searchParams.page), 10);

  const estado = ESTADOS.some((item) => item.value === estadoParam)
    ? estadoParam
    : "";
  const plan = PLANES.some((item) => item.value === planParam) ? planParam : "";
  const vista = VISTAS.some((item) => item.value === vistaParam)
    ? vistaParam
    : "";

  return {
    filtros: {
      texto: texto || undefined,
      estado: (estado || undefined) as FiltroEstadoBarberia | undefined,
      plan: (plan || undefined) as PlanSuscripcion | undefined,
      vencidas: vista === "vencidas",
      porVencer: vista === "porVencer",
      inactivas: vista === "inactivas",
      page: Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1,
      pageSize: 10,
    },
    texto,
    estado,
    plan,
    vista,
  };
}

function construirHref(
  actual: { texto: string; estado: string; plan: string; vista: string },
  page: number
): string {
  const params = new URLSearchParams();
  if (actual.texto) {
    params.set("q", actual.texto);
  }
  if (actual.estado) {
    params.set("estado", actual.estado);
  }
  if (actual.plan) {
    params.set("plan", actual.plan);
  }
  if (actual.vista) {
    params.set("vista", actual.vista);
  }
  if (page > 1) {
    params.set("page", String(page));
  }
  const query = params.toString();
  return query ? `/admin?${query}` : "/admin";
}

async function AdminContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { usuario, database } = await requireAdmin();
  const leidos = leerFiltros(await searchParams);

  const [resumen, alertas, pagina] = await Promise.all([
    getAdminResumen(usuario.id, database),
    getAdminAlertas(usuario.id, database),
    buscarBarberiasAdmin(usuario.id, database, leidos.filtros),
  ]);

  const datos = resumen ?? RESUMEN_VACIO;
  const alertasDatos = alertas ?? {
    porVencer: 0,
    vencidas: 0,
    inactivas: 0,
  };
  const items = pagina?.items ?? [];
  const total = pagina?.total ?? 0;
  const page = pagina?.page ?? 1;
  const pageSize = pagina?.pageSize ?? 10;
  const totalPaginas = Math.max(1, Math.ceil(total / pageSize));
  const hayFiltros = Boolean(
    leidos.texto || leidos.estado || leidos.plan || leidos.vista
  );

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

      <section
        aria-label="Alertas de suscripción y actividad"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <KpiCard
          label="Por vencer"
          sublabel="En los próximos 7 días"
          value={alertasDatos.porVencer}
          icon={Clock}
          tone="warning"
        />
        <KpiCard
          label="Vencidas"
          sublabel="Sin suspender automáticamente"
          value={alertasDatos.vencidas}
          icon={CalendarX2}
          tone="danger"
        />
        <KpiCard
          label="Inactivas"
          sublabel="Sin actividad en 14 días"
          value={alertasDatos.inactivas}
          icon={Activity}
          tone="accent"
        />
      </section>

      <CitasSemanaChart semanas={datos.citasPorSemana} />

      <section aria-label="Lista de barberías" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Barberías registradas</h2>
          <span className="text-sm tabular-nums text-muted-foreground">
            {total} en total
          </span>
        </div>

        <form
          method="get"
          action="/admin"
          className="space-y-3 rounded-2xl border border-border bg-card p-3"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              name="q"
              defaultValue={leidos.texto}
              placeholder="Buscar por nombre o enlace"
              aria-label="Buscar barbería por nombre o enlace"
              className="min-h-11 bg-secondary pl-10"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="space-y-1 text-xs text-muted-foreground">
              Estado
              <select
                name="estado"
                defaultValue={leidos.estado}
                className="h-11 w-full rounded-md border border-input bg-secondary px-3 text-sm text-foreground"
              >
                <option value="">Todos</option>
                {ESTADOS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs text-muted-foreground">
              Plan
              <select
                name="plan"
                defaultValue={leidos.plan}
                className="h-11 w-full rounded-md border border-input bg-secondary px-3 text-sm text-foreground"
              >
                <option value="">Todos</option>
                {PLANES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs text-muted-foreground">
              Vencimiento
              <select
                name="vista"
                defaultValue={leidos.vista}
                className="h-11 w-full rounded-md border border-input bg-secondary px-3 text-sm text-foreground"
              >
                <option value="">Todas</option>
                {VISTAS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex gap-2">
            <Button type="submit" className="min-h-11 flex-1 sm:flex-none">
              Aplicar filtros
            </Button>
            {hayFiltros ? (
              <Button
                asChild
                variant="outline"
                className="min-h-11 border-border bg-secondary"
              >
                <Link href="/admin">Limpiar</Link>
              </Button>
            ) : null}
          </div>
        </form>

        {items.length === 0 ? (
          <EmptyState
            icon={Store}
            title={hayFiltros ? "Sin resultados" : "Aún no hay barberías"}
            description={
              hayFiltros
                ? "Prueba con otro texto o quita los filtros."
                : "Crea la primera para empezar a operar en la plataforma."
            }
            action={
              hayFiltros ? (
                <Button asChild variant="outline">
                  <Link href="/admin">Limpiar filtros</Link>
                </Button>
              ) : (
                <Button asChild>
                  <Link href="/admin/nueva">
                    <Plus aria-hidden="true" />
                    Crear la primera
                  </Link>
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-3">
            {items.map((barberia) => (
              <BarberiaAcciones key={barberia.id} barberia={barberia} />
            ))}
          </div>
        )}

        {totalPaginas > 1 ? (
          <nav
            aria-label="Paginación de barberías"
            className="flex items-center justify-between gap-3 pt-2"
          >
            <Button
              asChild={page > 1}
              variant="outline"
              className="min-h-11 border-border bg-secondary"
              disabled={page <= 1}
            >
              {page > 1 ? (
                <Link href={construirHref(leidos, page - 1)}>Anterior</Link>
              ) : (
                <span>Anterior</span>
              )}
            </Button>
            <span className="text-sm tabular-nums text-muted-foreground">
              Página {page} de {totalPaginas}
            </span>
            <Button
              asChild={page < totalPaginas}
              variant="outline"
              className="min-h-11 border-border bg-secondary"
              disabled={page >= totalPaginas}
            >
              {page < totalPaginas ? (
                <Link href={construirHref(leidos, page + 1)}>Siguiente</Link>
              ) : (
                <span>Siguiente</span>
              )}
            </Button>
          </nav>
        ) : null}
      </section>
    </>
  );
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<AdminResumenSkeleton />}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  );
}
