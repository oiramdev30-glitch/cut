import type { Metadata } from "next";
import { Suspense } from "react";

import { utcToLocal } from "@/lib/time";
import { listAvisosPanel } from "@/server/queries";

import { PanelPageHeader } from "../_components/page-header";
import { AvisosSkeleton } from "../_components/skeletons";
import { requireDuenoPanel } from "../_lib/require-panel";
import { AvisosPanel, type AvisoPanelItem } from "./avisos-panel";

export const metadata: Metadata = {
  title: "Avisos",
  description: "Publica avisos informativos en tu página pública.",
};

async function AvisosContent() {
  const { barberia, database } = await requireDuenoPanel();
  const hoy = utcToLocal(new Date(), barberia.timezone).fecha;
  const avisos = await listAvisosPanel(barberia.id, database);

  const items: AvisoPanelItem[] = avisos.map((aviso) => ({
    id: aviso.id,
    texto: aviso.texto,
    tipo: aviso.tipo,
    activo: aviso.activo,
    inicioFecha: aviso.inicioAt
      ? utcToLocal(new Date(aviso.inicioAt), barberia.timezone).fecha
      : null,
    finFecha: aviso.finAt
      ? utcToLocal(new Date(aviso.finAt), barberia.timezone).fecha
      : null,
  }));

  return (
    <>
      <PanelPageHeader
        title="Avisos"
        description="Publica avisos informativos para tus clientes."
      />
      <AvisosPanel avisos={items} timezone={barberia.timezone} hoy={hoy} />
    </>
  );
}

export default function AvisosPage() {
  return (
    <Suspense fallback={<AvisosSkeleton />}>
      <AvisosContent />
    </Suspense>
  );
}
