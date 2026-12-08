import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { adminMobileNav, adminNavItems } from "@/lib/navigation";

import { MobileMore } from "@/app/_components/mobile-more";
import { NavLink } from "@/app/_components/nav-link";
import { UserMenu } from "@/app/_components/user-menu";

import { cerrarSesionAction } from "@/app/panel/actions";

interface AdminShellProps {
  usuarioEmail: string;
  tienePanel: boolean;
  children: ReactNode;
}

export function AdminShell({
  usuarioEmail,
  tienePanel,
  children,
}: AdminShellProps) {
  const items = adminNavItems();
  const { primary, more } = adminMobileNav();
  const panelHref = tienePanel ? "/panel" : undefined;

  return (
    <div className="min-h-dvh bg-muted/30 md:grid md:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:gap-4 md:overflow-y-auto md:border-r md:bg-background/60 md:px-4 md:py-6">
        <div className="space-y-1 px-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Plataforma
          </p>
          <p className="truncate text-base font-semibold">Administración</p>
        </div>

        <nav aria-label="Secciones de administración" className="flex-1">
          <ul className="space-y-1">
            {items.map((item) => (
              <li key={item.key}>
                <NavLink
                  href={item.href}
                  className="flex h-10 items-center rounded-md px-3 text-sm transition-colors hover:bg-accent"
                  activeClassName="bg-accent font-medium text-foreground"
                  inactiveClassName="text-muted-foreground"
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-2 border-t pt-4">
          {panelHref ? (
            <Button asChild variant="ghost" className="w-full justify-start">
              <Link href={panelHref}>Ir a mi panel</Link>
            </Button>
          ) : null}
          <form action={cerrarSesionAction}>
            <Button type="submit" variant="ghost" className="w-full justify-start">
              Salir
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b bg-background/80 px-4 py-3 backdrop-blur md:px-8">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground md:hidden">
              Plataforma
            </p>
            <p className="truncate text-base font-semibold md:text-lg">
              Administración
            </p>
          </div>
          <UserMenu email={usuarioEmail} panelHref={panelHref} />
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 pt-4 pb-28 md:px-8 md:py-8">
          {children}
        </main>
      </div>

      <nav
        aria-label="Accesos rápidos"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-3">
          {primary.map((item) => (
            <li key={item.key}>
              <NavLink
                href={item.href}
                className="flex min-h-14 flex-col items-center justify-center px-1 text-xs"
                activeClassName="font-medium text-foreground"
                inactiveClassName="text-muted-foreground"
              >
                {item.label}
              </NavLink>
            </li>
          ))}
          <li>
            <MobileMore
              items={more}
              usuarioEmail={usuarioEmail}
              panelHref={panelHref}
            />
          </li>
        </ul>
      </nav>
    </div>
  );
}
