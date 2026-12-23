"use client";

import { Toaster } from "sonner";

/**
 * Toasts del panel con Sonner y el tema oscuro. En móvil se elevan sobre
 * la barra inferior y la barra fija de guardado
 * (`env(safe-area-inset-bottom)` + alturas de ambas barras); en escritorio
 * quedan abajo a la derecha, también por encima de la barra de guardado.
 * Debe montarse una sola vez dentro de un contenedor `.panel-theme`
 * (PanelShell, AdminShell o PublicShell).
 */
export function AppToaster() {
  return (
    <Toaster
      theme="dark"
      position="bottom-right"
      expand={false}
      closeButton
      richColors={false}
      toastOptions={{
        classNames: {
          toast:
            "border-border bg-card text-card-foreground shadow-lg",
          success: "border-status-confirmed/50",
          error: "border-status-cancelled/60",
          info: "border-brand/50",
          warning: "border-status-noshow/50",
          closeButton:
            "border-border bg-secondary text-muted-foreground hover:text-foreground",
        },
      }}
      offset={{ bottom: "5.5rem", right: "1.5rem" }}
      mobileOffset={{
        bottom: "calc(env(safe-area-inset-bottom) + 8.75rem)",
        left: "1rem",
        right: "1rem",
      }}
    />
  );
}
