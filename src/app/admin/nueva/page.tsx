import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/app/_components/page-header";

import { AdminNuevaSkeleton } from "../_components/skeletons";
import { requireAdmin } from "../_lib/require-admin";
import { CrearBarberiaForm } from "../crear-barberia-form";

export const metadata: Metadata = {
  title: "Nueva barbería · Administración",
  description: "Crea una barbería y comparte el enlace del dueño.",
  robots: { index: false, follow: false },
};

async function NuevaContent() {
  await requireAdmin();

  return (
    <>
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver a administración
      </Link>

      <PageHeader
        title="Nueva barbería"
        description="Crea una barbería y comparte el enlace del dueño."
      />

      <CrearBarberiaForm />
    </>
  );
}

export default function NuevaBarberiaPage() {
  return (
    <Suspense fallback={<AdminNuevaSkeleton />}>
      <NuevaContent />
    </Suspense>
  );
}
