import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { PanelPageHeader } from "../_components/page-header";
import { PanelShell } from "../_components/panel-shell";
import { requireDuenoPanel } from "../_lib/require-panel";
import { AjustesForm } from "./ajustes-form";

export const metadata: Metadata = {
  title: "Ajustes",
  description: "Configura los ajustes generales de tu barbería.",
};

function AjustesSkeleton() {
  return (
    <div className="h-96 animate-pulse rounded-xl border bg-card" aria-hidden="true" />
  );
}

async function AjustesContent() {
  const { usuario, barberia } = await requireDuenoPanel();

  return (
    <PanelShell
      slug={barberia.slug}
      esDueno
      barberiaNombre={barberia.nombre}
      usuarioEmail={usuario.email}
    >
      <PanelPageHeader
        title="Ajustes"
        description="Configura los datos generales y las reglas de reserva."
      />

      <Card>
        <CardHeader>
          <CardTitle>Ajustes de la barbería</CardTitle>
          <CardDescription>
            Estos datos se usan en la página pública y en las reservas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AjustesForm barberia={barberia} />
        </CardContent>
      </Card>
    </PanelShell>
  );
}

export default function AjustesPage() {
  return (
    <Suspense fallback={<AjustesSkeleton />}>
      <AjustesContent />
    </Suspense>
  );
}
