import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { cerrarSesionAction } from "../actions";

export type PanelSection =
  | "panel"
  | "agenda"
  | "servicios"
  | "barberos"
  | "horarios"
  | "perfil"
  | "ajustes";

interface NavItem {
  label: string;
  href?: string;
  section: PanelSection;
  disabled?: boolean;
  soloDueno?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Agenda", href: "/panel/agenda", section: "agenda" },
  { label: "Servicios", href: "/panel/servicios", section: "servicios", soloDueno: true },
  { label: "Barberos", href: "/panel/barberos", section: "barberos", soloDueno: true },
  { label: "Horarios", href: "/panel/horarios", section: "horarios" },
  { label: "Perfil", href: "/panel/perfil", section: "perfil" },
  { label: "Ajustes", href: "/panel/ajustes", section: "ajustes", soloDueno: true },
];

interface PanelShellProps {
  barberiaNombre: string;
  usuarioEmail: string;
  active: PanelSection;
  rol: "dueno" | "barbero";
  children: ReactNode;
}

export function PanelShell({
  barberiaNombre,
  usuarioEmail,
  active,
  rol,
  children,
}: PanelShellProps) {
  const items = NAV_ITEMS.filter((item) => !item.soloDueno || rol === "dueno");
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <Link
              href="/panel"
              className="text-sm text-muted-foreground hover:underline"
            >
              Panel
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight">
              {barberiaNombre}
            </h1>
            <p className="text-sm text-muted-foreground">{usuarioEmail}</p>
          </div>
          <form action={cerrarSesionAction}>
            <Button type="submit" variant="outline" size="sm">
              Salir
            </Button>
          </form>
        </header>

        <nav aria-label="Secciones del panel">
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {items.map((item) => (
              <li key={item.label}>
                {item.disabled || !item.href ? (
                  <span
                    aria-disabled="true"
                    title="Próximamente"
                    className="flex h-10 items-center justify-center rounded-md border bg-card px-3 text-sm text-muted-foreground"
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    aria-current={active === item.section ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center justify-center rounded-md border bg-card px-3 text-sm transition-colors hover:bg-accent",
                      active === item.section
                        ? "border-primary font-medium text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {children}
      </div>
    </main>
  );
}
