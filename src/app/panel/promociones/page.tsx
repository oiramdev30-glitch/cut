import type { Metadata } from "next";
import { Suspense } from "react";

import { logoPublicUrl } from "@/lib/logo-url";
import {
  getLealtadConfig,
  listarServiciosLealtadIds,
} from "@/server/queries/lealtad";
import { listServicios } from "@/server/queries/catalog";

import { PanelPageHeader } from "../_components/page-header";
import { PromocionesSkeleton } from "../_components/skeletons";
import { requireDuenoPanel } from "../_lib/require-panel";
import { PromocionesForm } from "./promociones-form";

export const metadata: Metadata = {
  title: "Promociones",
  description: "Configura la tarjeta de lealtad de tu barbería.",
};

async function PromocionesContent() {
  const { barberia, database } = await requireDuenoPanel();

  const [config, servicios, serviciosIds] = await Promise.all([
    getLealtadConfig(barberia.id, database).catch(() => null),
    listServicios(barberia.id, database),
    listarServiciosLealtadIds(barberia.id, database).catch(() => []),
  ]);

  return (
    <>
      <PanelPageHeader
        title="Promociones"
        description="Premia a tus clientes frecuentes con una tarjeta de lealtad."
      />
      <PromocionesForm
        config={
          config
            ? {
                creada: true,
                activa: config.activa,
                metaCortes: config.metaCortes,
                premioTipo: config.premioTipo,
                premioServicioId: config.premioServicioId,
                premioPorcentaje: config.premioPorcentaje,
                premioTexto: config.premioTexto,
                serviciosCuentan: config.serviciosCuentan,
                serviciosIds: config.serviciosCuentan === "seleccionados" ? serviciosIds : [],
                colorTarjeta: config.colorTarjeta,
                iconoSello: config.iconoSello,
              }
            : null
        }
        serviciosIds={serviciosIds}
        servicios={servicios.map((servicio) => ({
          id: servicio.id,
          nombre: servicio.nombre,
        }))}
        barberiaNombre={barberia.nombre}
        logoUrl={logoPublicUrl(barberia.logoPath)}
      />
    </>
  );
}

export default function PromocionesPage() {
  return (
    <Suspense fallback={<PromocionesSkeleton />}>
      <PromocionesContent />
    </Suspense>
  );
}
