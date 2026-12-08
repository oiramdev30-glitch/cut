import type { ReactNode } from "react";

import { AdminShell } from "../_components/admin-shell";
import { requireAdmin } from "./require-admin";

/**
 * Verifica la sesión de administrador y monta el cascarón persistente dentro
 * del `<Suspense>` del layout. Las páginas quedan como contenido.
 */
export async function AdminGuard({ children }: { children: ReactNode }) {
  const { usuario, tienePanel } = await requireAdmin();

  return (
    <AdminShell usuarioEmail={usuario.email} tienePanel={tienePanel}>
      {children}
    </AdminShell>
  );
}
