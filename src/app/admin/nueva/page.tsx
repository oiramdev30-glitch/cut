import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminShell } from "../_components/admin-shell";
import { requireAdmin } from "../_lib/require-admin";
import { CrearBarberiaForm } from "../crear-barberia-form";

export const metadata: Metadata = {
  title: "Nueva barbería · Administración",
  description: "Crea una barbería y comparte el enlace del dueño.",
  robots: { index: false, follow: false },
};

function NuevaSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4" aria-hidden="true">
      <div className="h-12 animate-pulse rounded-xl border bg-card" />
      <div className="h-40 animate-pulse rounded-2xl border bg-card" />
      <div className="h-48 animate-pulse rounded-2xl border bg-card" />
      <div className="h-36 animate-pulse rounded-2xl border bg-card" />
    </div>
  );
}

async function NuevaContent() {
  const { usuario, tienePanel } = await requireAdmin();

  return (
    <AdminShell
      usuarioEmail={usuario.email}
      tienePanel={tienePanel}
      title="Nueva barbería"
      subtitle="Administración de plataforma"
    >
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver a administración
      </Link>

      <CrearBarberiaForm />
    </AdminShell>
  );
}

export default function NuevaBarberiaPage() {
  return (
    <Suspense fallback={<NuevaSkeleton />}>
      <NuevaContent />
    </Suspense>
  );
}
