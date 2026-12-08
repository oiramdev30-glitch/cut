import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listBarberiasAdmin } from "@/server/queries/admin";

import { AdminShell } from "./_components/admin-shell";
import { requireAdmin } from "./_lib/require-admin";
import { BarberiaAcciones } from "./barberia-acciones";
import { CrearBarberiaForm } from "./crear-barberia-form";

export const metadata: Metadata = {
  title: "Administración de la plataforma",
  description: "Crea barberías y gestiona su acceso.",
  robots: { index: false, follow: false },
};

function AdminSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-48 animate-pulse rounded-xl border bg-card" />
      <div className="h-48 animate-pulse rounded-xl border bg-card" />
    </div>
  );
}

async function AdminContent() {
  const { usuario, database, tienePanel } = await requireAdmin();
  const barberias = await listBarberiasAdmin(usuario.id, database);
  const lista = barberias ?? [];

  return (
    <AdminShell usuarioEmail={usuario.email} tienePanel={tienePanel}>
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
