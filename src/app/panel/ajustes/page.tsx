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
import { AjustesSkeleton } from "../_components/skeletons";
import { requireDuenoPanel } from "../_lib/require-panel";
import { AjustesForm } from "./ajustes-form";

export const metadata: Metadata = {
  title: "Ajustes",
  description: "Configura los ajustes generales de tu barbería.",
};

async function AjustesContent() {
  const { barberia } = await requireDuenoPanel();

  return (
    <>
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
    </>
  );
}

export default function AjustesPage() {
  return (
    <Suspense fallback={<AjustesSkeleton />}>
      <AjustesContent />
    </Suspense>
  );
}
