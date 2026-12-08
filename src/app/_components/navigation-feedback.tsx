"use client";

import { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface NavigationFeedbackValue {
  pendingHref: string | null;
  setPendingHref: (href: string | null) => void;
}

const NavigationFeedbackContext =
  createContext<NavigationFeedbackValue | null>(null);

/**
 * Estado optimista de navegación: mantiene el enlace activo desde el toque y
 * dibuja una barra fina de progreso. El cascarón no se vuelve a montar.
 */
export function NavigationFeedback({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const setPending = useCallback((href: string | null) => {
    setPendingHref(href);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setPendingHref(null), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPendingHref(null);
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [pendingHref]);

  const value = useMemo(
    () => ({ pendingHref, setPendingHref: setPending }),
    [pendingHref, setPending]
  );

  return (
    <NavigationFeedbackContext.Provider value={value}>
      <div
        aria-hidden="true"
        data-pending={pendingHref ? "true" : "false"}
        className="nav-progress pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 bg-brand-bright"
      />
      {children}
    </NavigationFeedbackContext.Provider>
  );
}

export function useNavigationFeedback(): NavigationFeedbackValue {
  const value = useContext(NavigationFeedbackContext);
  if (!value) {
    throw new Error(
      "useNavigationFeedback debe usarse dentro de NavigationFeedback"
    );
  }

  return value;
}

/**
 * Debe vivir dentro de un `<Link>`. Marca el destino como pendiente en cuanto
 * Next lo reporta, incluso antes de que cambie la URL.
 */
export function LinkStatusWatcher({ href }: { href: string }) {
  const { pending } = useLinkStatus();
  const { setPendingHref } = useNavigationFeedback();

  useEffect(() => {
    if (pending) {
      setPendingHref(href);
    }
  }, [pending, href, setPendingHref]);

  return null;
}
