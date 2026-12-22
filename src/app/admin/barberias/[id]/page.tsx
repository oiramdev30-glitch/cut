import {
  ArrowLeft,
  CalendarDays,
  Scissors,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EmptyState } from "@/app/_components/empty-state";
import { PageHeader } from "@/app/_components/page-header";
import { Button } from "@/components/ui/button";
import { formatMxn } from "@/lib/format";
import { utcToLocal } from "@/lib/time";
import {
  getAdminBarberiaDetalle,
  listAuditoriaBarberia,
  listNotasAdmin,
} from "@/server/queries/admin";

import { AdminDetalleSkeleton } from "../../_components/skeletons";
import { requireAdmin } from "../../_lib/require-admin";
import { AdminAccionesDetalle } from "./admin-acciones-detalle";
import { NotasPanel } from "./notas-panel";

export const metadata: Metadata = {
  title: "Detalle de barbería · Administración",
  description: "Plan, pagos, notas y auditoría de una barbería.",
  robots: { index: false, follow: false },
};

const ESTADO_META: Record<
  "pendiente" | "activa" | "suspendida",
  { label: string; className: string }
> = {
  pendiente: {
    label: "Pendiente",
    className: "border-status-noshow/40 bg-status-noshow-bg text-status-noshow",
  },
  activa: {
    label: "Activa",
    className:
      "border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed",
  },
  suspendida: {
    label: "Suspendida",
    className:
      "border-status-cancelled/40 bg-status-cancelled-bg text-status-cancelled",
  },
};

const ACCION_LABELS: Record<string, string> = {
  "barberia.crear": "Barbería creada",
  "barberia.suspender": "Barbería suspendida",
  "barberia.reactivar": "Barbería reactivada",
  "invitacion.dueno.generar": "Invitación del dueño generada",
  "invitacion.dueno.revocar": "Invitación del dueño revocada",
  "suscripcion.cambiar_plan": "Plan actualizado",
  "suscripcion.registrar_pago": "Pago registrado",
  "nota.crear": "Nota creada",
  "nota.editar": "Nota actualizada",
  "nota.borrar": "Nota borrada",
};

const INVITACION_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  usada: "Usada",
  vencida: "Vencida",
  revocada: "Revocada",
  sin_invitacion: "Sin invitación",
};

const PASO_LABELS: Record<"servicios" | "horarios" | "whatsapp", string> = {
  servicios: "Servicios",
  horarios: "Horarios",
  whatsapp: "WhatsApp",
};

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function EstadoBadge({ estado }: { estado: "pendiente" | "activa" | "suspendida" }) {
  const meta = ESTADO_META[estado];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[11px] font-medium ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

async function DetalleContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { usuario, database } = await requireAdmin();

  const [detalle, notas, auditoria] = await Promise.all([
    getAdminBarberiaDetalle(usuario.id, id, database),
    listNotasAdmin(usuario.id, id, database),
    listAuditoriaBarberia(usuario.id, id, database),
  ]);

  if (!detalle) {
    notFound();
  }

  const hoy = utcToLocal(new Date(), detalle.timezone).fecha;

  const pasos = Object.entries(detalle.primerosPasos) as [
    keyof typeof PASO_LABELS,
    boolean,
  ][];

  return (
    <>
      <div>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="min-h-10 text-muted-foreground"
        >
          <Link href="/admin">
            <ArrowLeft aria-hidden="true" />
            Volver a barberías
          </Link>
        </Button>
      </div>

      <PageHeader
        title={detalle.nombre}
        description={`/${detalle.slug}`}
      >
        <EstadoBadge estado={detalle.estado} />
      </PageHeader>

      <section
        aria-label="Resumen de la barbería"
        className="grid grid-cols-2 gap-3"
      >
        <div className="rounded-2xl border border-border bg-card p-4">
          <span className="text-sm text-muted-foreground">Barberos activos</span>
          <p className="mt-3 flex items-center gap-2 text-2xl font-bold tabular-nums">
            <Users className="size-5 text-status-confirmed" aria-hidden="true" />
            {detalle.cantidadBarberos}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <span className="text-sm text-muted-foreground">
            Servicios activos
          </span>
          <p className="mt-3 flex items-center gap-2 text-2xl font-bold tabular-nums">
            <Scissors className="size-5 text-brand-bright" aria-hidden="true" />
            {detalle.cantidadServicios}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <span className="text-sm text-muted-foreground">Citas último mes</span>
          <p className="mt-3 flex items-center gap-2 text-2xl font-bold tabular-nums">
            <CalendarDays
              className="size-5 text-status-noshow"
              aria-hidden="true"
            />
            {detalle.citasUltimoMes}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <span className="text-sm text-muted-foreground">Última actividad</span>
          {detalle.ultimaActividad ? (
            <p className="mt-3 text-sm font-semibold">
              {formatFecha(detalle.ultimaActividad)}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Sin actividad registrada. No hay citas ni sesiones guardadas.
            </p>
          )}
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-base font-semibold">Suscripción e invitación</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-secondary p-3">
            <span className="text-xs text-muted-foreground">Plan actual</span>
            <p className="mt-1 text-sm font-semibold capitalize">
              {detalle.plan}
            </p>
            <p className="text-xs text-muted-foreground">
              {detalle.venceAt
                ? `Vence el ${formatFecha(detalle.venceAt)}`
                : "Sin vencimiento"}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-secondary p-3">
            <span className="text-xs text-muted-foreground">Pago</span>
            <p className="mt-1 text-sm font-semibold capitalize">
              {detalle.pagoEstado}
            </p>
            <p className="text-xs text-muted-foreground">
              {detalle.montoCentavos !== null
                ? formatMxn(detalle.montoCentavos)
                : "Sin monto registrado"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {pasos.map(([paso, hecho]) => (
            <span
              key={paso}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                hecho
                  ? "border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed"
                  : "border-border bg-secondary text-muted-foreground"
              }`}
            >
              {PASO_LABELS[paso]}
              {hecho ? " listo" : " pendiente"}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            Invitación:{" "}
            {INVITACION_LABELS[detalle.invitacionDueno] ??
              detalle.invitacionDueno}
          </span>
        </div>
      </section>

      <AdminAccionesDetalle barberia={detalle} hoy={hoy} />

      <NotasPanel barberiaId={detalle.id} notas={notas ?? []} />

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Auditoría de esta barbería</h2>
        {!auditoria || auditoria.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="Sin movimientos"
            description="Las acciones de administración sobre esta barbería aparecerán aquí."
          />
        ) : (
          <ol className="space-y-2">
            {auditoria.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-brand-bright/40 bg-brand-muted text-brand-bright">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold">
                      {ACCION_LABELS[item.accion] ?? "Acción administrativa"}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {formatFecha(item.createdAt)}
                    </span>
                  </div>
                  {item.adminEmail ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {item.adminEmail}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

export default function AdminBarberiaDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminDetalleSkeleton />}>
      <DetalleContent params={params} />
    </Suspense>
  );
}
