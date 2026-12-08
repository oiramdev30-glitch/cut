import { User } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { EmptyState } from "@/app/_components/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getBarberoById } from "@/server/queries/catalog";

import { PanelPageHeader } from "../_components/page-header";
import { PerfilSkeleton } from "../_components/skeletons";
import { requirePanel } from "../_lib/require-panel";
import { PerfilForm } from "./perfil-form";

export const metadata: Metadata = {
  title: "Perfil",
  description: "Edita tu nombre como barbero.",
};

async function PerfilContent() {
  const { barberia, database, context } = await requirePanel();
  const barbero = context.barberoId
    ? await getBarberoById(barberia.id, context.barberoId, database)
    : null;

  return (
    <>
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
            <EmptyState
              icon={User}
              title="Sin barbero vinculado"
              description="Tu usuario todavía no está vinculado a un barbero."
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}

export default function PerfilPage() {
  return (
    <Suspense fallback={<PerfilSkeleton />}>
      <PerfilContent />
    </Suspense>
  );
}
