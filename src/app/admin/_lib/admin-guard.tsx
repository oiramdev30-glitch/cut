import type { ReactNode } from "react";

import { requireAdmin } from "./require-admin";

/**
 * Verifica la sesión de administrador dentro de un componente async que vive
 * bajo un `<Suspense>` del layout. No lee nada dinámico fuera de él.
 */
export async function AdminGuard({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}
