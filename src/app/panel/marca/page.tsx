import type { Metadata } from "next";
import { Suspense } from "react";

import { logoPublicUrl } from "@/lib/logo-url";

import { PanelPageHeader } from "../_components/page-header";
import { MarcaSkeleton } from "../_components/skeletons";
import { requireDuenoPanel } from "../_lib/require-panel";
import { MarcaForm } from "./marca-form";

export const metadata: Metadata = {
  title: "Marca",
  description: "Personaliza el logo, color y presencia de tu barbería.",
};

async function MarcaContent() {
  const { barberia } = await requireDuenoPanel();

  return (
    <>
      <PanelPageHeader
        title="Marca"
        description="Personaliza cómo se ve tu barbería en la página pública."
      />

      <MarcaForm
        barberia={{
          nombre: barberia.nombre,
          slug: barberia.slug,
          logoPath: barberia.logoPath,
          logoUrl: logoPublicUrl(barberia.logoPath),
          colorAcento: barberia.colorAcento,
          descripcion: barberia.descripcion,
          instagram: barberia.instagram,
        }}
      />
    </>
  );
}

export default function MarcaPage() {
  return (
    <Suspense fallback={<MarcaSkeleton />}>
      <MarcaContent />
    </Suspense>
  );
}
