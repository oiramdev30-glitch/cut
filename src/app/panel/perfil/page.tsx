import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { esDueno } from "@/server/permissions";
import { getBarberoById } from "@/server/queries/catalog";

import { PanelPageHeader } from "../_components/page-header";
import { PanelShell } from "../_components/panel-shell";
import { requirePanel } from "../_lib/require-panel";
import { PerfilForm } from "./perfil-form";

export const metadata: Metadata = {
  title: "Perfil",
  description: "Edita tu nombre como barbero.",
};

function PerfilSkeleton() {
  return (
    <div className="h-64 animate-pulse rounded-xl border bg-card" aria-hidden="true" />
  );
}

async function PerfilContent() {
  const { usuario, barberia, database, context } = await requirePanel();
  const barbero = context.barberoId
    ? await getBarberoById(barberia.id, context.barberoId, database)
    : null;

  return (
    <PanelShell
      slug={barberia.slug}
      esDueno={esDueno(context)}
      barberiaNombre={barberia.nombre}
      usuarioEmail={usuario.email}
    >
      <PanelPageHeader
        title="Mi perfil"
        description="Así te ven tus clientes en la página pública y en la agenda."
      />

      <Card>
        <CardHeader>
          <CardTitle>Datos del barbero</CardTitle>
          <CardDescription>
            Este nombre aparece en la página pública y en la agenda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {barbero ? (
            <PerfilForm nombre={barbero.nombre} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Tu usuario todavía no está vinculado a un barbero.
            </p>
          )}
        </CardContent>
      </Card>
    </PanelShell>
  );
}

export default function PerfilPage() {
  return (
    <Suspense fallback={<PerfilSkeleton />}>
      <PerfilContent />
    </Suspense>
  );
}
