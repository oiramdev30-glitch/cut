import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  listAuditoriaAdmin,
  listBarberiasAdmin,
} from "@/server/queries/admin";

import { AdminShell } from "./_components/admin-shell";
import { requireAdmin } from "./_lib/require-admin";
import { BarberiaAcciones } from "./barberia-acciones";
import { CrearBarberiaForm } from "./crear-barberia-form";

export const metadata: Metadata = {
  title: "Administración de la plataforma",
  description: "Crea barberías y gestiona su acceso.",
  robots: { index: false, follow: false },
};

export const instant = false;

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

function AdminSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-48 animate-pulse rounded-xl border bg-card" />
      <div className="h-48 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

async function AdminContent() {
  const { usuario, database } = await requireAdmin();
  const [barberias, auditoria] = await Promise.all([
    listBarberiasAdmin(usuario.id, database),
    listAuditoriaAdmin(usuario.id, database),
  ]);

  const lista = barberias ?? [];

  return (
    <AdminShell usuarioEmail={usuario.email}>
      <Card>
        <CardHeader>
          <CardTitle>Nueva barbería</CardTitle>
          <CardDescription>
            Crea la barbería y comparte el enlace para que el dueño active su
            cuenta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CrearBarberiaForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Barberías</CardTitle>
          <CardDescription>
            Una barbería pendiente aún no tiene dueño con acceso al panel.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {lista.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aún no hay barberías.
            </p>
          ) : (
            lista.map((barberia) => (
              <BarberiaAcciones key={barberia.id} barberia={barberia} />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Últimos movimientos</CardTitle>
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

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}
