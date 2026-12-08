import type { ReactNode } from "react";

import { requirePanelSession } from "./require-panel";

/**
 * Verifica la sesión dentro de un componente async que vive bajo el
 * `<Suspense>` del layout. No lee nada dinámico fuera de él.
 */
export async function PanelGuard({ children }: { children: ReactNode }) {
  await requirePanelSession();
  return children;
}
