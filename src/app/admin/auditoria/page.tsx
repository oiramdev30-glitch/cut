import {
  Ban,
  PauseCircle,
  PlayCircle,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { listAuditoriaAdmin } from "@/server/queries/admin";

import { AdminShell } from "../_components/admin-shell";
import { requireAdmin } from "../_lib/require-admin";

export const metadata: Metadata = {
  title: "Auditoría · Administración",
  description: "Registro de acciones de administración de la plataforma.",
  robots: { index: false, follow: false },
};

interface AccionMeta {
  label: string;
  icon: LucideIcon;
  className: string;
}

const ACCION_META: Record<string, AccionMeta> = {
  "barberia.crear": {
    label: "Creó barbería",
    icon: PlusCircle,
    className:
      "border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed",
  },
  "barberia.suspender": {
    label: "Suspendió barbería",
    icon: PauseCircle,
    className:
      "border-status-cancelled/40 bg-status-cancelled-bg text-status-cancelled",
  },
  "barberia.reactivar": {
    label: "Reactivó barbería",
    icon: PlayCircle,
    className:
      "border-status-confirmed/40 bg-status-confirmed-bg text-status-confirmed",
  },
  "invitacion.dueno.generar": {
    label: "Generó invitación del dueño",
    icon: RefreshCw,
    className: "border-brand-bright/40 bg-brand-muted text-brand-bright",
  },
  "invitacion.dueno.revocar": {
    label: "Revocó invitación del dueño",
    icon: Ban,
    className:
      "border-status-noshow/40 bg-status-noshow-bg text-status-noshow",
  },
};

const ACCION_FALLBACK: AccionMeta = {
  label: "Acción administrativa",
  icon: ShieldCheck,
  className: "border-border bg-secondary text-muted-foreground",
};

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function AuditoriaSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      <div className="h-6 w-40 animate-pulse rounded bg-muted" />
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="h-20 animate-pulse rounded-2xl border bg-card"
        />
      ))}
    </div>
  );
}

async function AuditoriaContent() {
  const { usuario, database, tienePanel } = await requireAdmin();
  const auditoria = await listAuditoriaAdmin(usuario.id, database);

  return (
    <AdminShell
      usuarioEmail={usuario.email}
      tienePanel={tienePanel}
      title="Auditoría"
      subtitle="Administración de plataforma"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Actividad reciente</h2>
        <span className="text-sm text-muted-foreground">Últimos eventos</span>
      </div>

      {!auditoria || auditoria.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center">
          <p className="text-sm text-muted-foreground">
            Todavía no hay movimientos.
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {auditoria.map((item) => {
            const meta = ACCION_META[item.accion] ?? ACCION_FALLBACK;
            const Icon = meta.icon;

            return (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full border ${meta.className}`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold">{meta.label}</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {formatFecha(item.createdAt)}
                    </span>
                  </div>
                  {item.barberiaNombre ? (
                    <p className="truncate text-sm text-brand-bright">
                      {item.barberiaNombre}
                    </p>
                  ) : null}
                  {item.adminEmail ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {item.adminEmail}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </AdminShell>
  );
}

export default function AuditoriaPage() {
  return (
    <Suspense fallback={<AuditoriaSkeleton />}>
      <AuditoriaContent />
    </Suspense>
  );
}
