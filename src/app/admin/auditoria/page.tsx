import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listAuditoriaAdmin } from "@/server/queries/admin";

import { AdminShell } from "../_components/admin-shell";
import { requireAdmin } from "../_lib/require-admin";

export const metadata: Metadata = {
  title: "Auditoría · Administración",
  description: "Registro de acciones de administración de la plataforma.",
  robots: { index: false, follow: false },
};

const ACCION_LABEL: Record<string, string> = {
  "barberia.crear": "Barbería creada",
  "barberia.suspender": "Barbería suspendida",
  "barberia.reactivar": "Barbería reactivada",
  "invitacion.dueno.generar": "Enlace del dueño generado",
  "invitacion.dueno.revocar": "Invitación del dueño revocada",
};

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function AuditoriaSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-64 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

async function AuditoriaContent() {
  const { usuario, database, tienePanel } = await requireAdmin();
  const auditoria = await listAuditoriaAdmin(usuario.id, database);

  return (
    <AdminShell usuarioEmail={usuario.email} tienePanel={tienePanel}>
      <Card>
        <CardHeader>
          <CardTitle>Auditoría</CardTitle>
          <CardDescription>
            Registro de auditoría de las acciones de administración.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!auditoria || auditoria.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Todavía no hay movimientos.
            </p>
          ) : (
            <ul className="space-y-2">
              {auditoria.map((item) => (
                <li
                  key={item.id}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  <p className="font-medium">
                    {ACCION_LABEL[item.accion] ?? item.accion}
                    {item.barberiaNombre ? ` · ${item.barberiaNombre}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatFecha(item.createdAt)}
                    {item.adminEmail ? ` · ${item.adminEmail}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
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
