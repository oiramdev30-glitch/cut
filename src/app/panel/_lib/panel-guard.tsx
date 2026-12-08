import type { ReactNode } from "react";

import { esDueno } from "@/server/permissions";

import { PanelShell } from "../_components/panel-shell";
import { requirePanelShell } from "./require-panel";

/**
 * Verifica la sesión y monta el cascarón persistente. El `<Suspense>` del
 * layout solo envuelve esta lectura; las páginas quedan como contenido.
 */
export async function PanelGuard({ children }: { children: ReactNode }) {
  const { usuario, context, barberia } = await requirePanelShell();

  if (!context || !barberia) {
    return children;
  }

  return (
    <PanelShell
      slug={barberia.slug}
      esDueno={esDueno(context)}
      barberiaNombre={barberia.nombre}
      usuarioEmail={usuario.email}
    >
      {children}
    </PanelShell>
  );
}
