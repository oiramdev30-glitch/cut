import Link from "next/link";
import type { ReactNode } from "react";

import {
  panelInicioItem,
  panelMobileNav,
  panelNavGroups,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

import { AppToaster } from "@/app/_components/app-toaster";
import { NavLink } from "@/app/_components/nav-link";
import { NavigationFeedback } from "@/app/_components/navigation-feedback";
import { UnsavedChangesProvider } from "@/app/_components/unsaved-changes";
import { UserMenu } from "@/app/_components/user-menu";

import { CopyLinkButton } from "../copy-link-button";
import { PANEL_ICONS } from "./panel-nav-icons";
import { PanelMobileDrawer } from "./panel-mobile-drawer";
import { PanelNavSections } from "./panel-nav-sections";

interface PanelShellProps {
  barberiaNombre: string;
  barberiaLogoUrl: string | null;
  usuarioEmail: string;
  slug: string;
  esDueno: boolean;
  children: ReactNode;
}

function Emblema({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-10 w-1.5 shrink-0 flex-col overflow-hidden rounded-full",
        className
      )}
    >
      <span className="flex-1 bg-brand-bright" />
      <span className="h-1 bg-foreground/70" />
      <span className="flex-1 bg-barber-red" />
    </span>
  );
}

export function PanelShell({
  barberiaNombre,
  barberiaLogoUrl,
  usuarioEmail,
  slug,
  esDueno,
  children,
}: PanelShellProps) {
  const inicio = panelInicioItem(esDueno);
  const groups = panelNavGroups(esDueno);
  const { primary } = panelMobileNav(esDueno);
  const InicioIcon = PANEL_ICONS.inicio;

  return (
    <UnsavedChangesProvider>
      <NavigationFeedback>
        <div className="panel-theme min-h-dvh w-full overflow-x-hidden bg-background text-foreground md:flex">
          <aside className="hidden border-r border-border md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:gap-4 md:overflow-y-auto md:px-4 md:py-6">
            <div className="flex items-center gap-3 px-2">
              <Emblema />
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Panel
                </p>
                <p className="truncate text-base font-semibold">
                  {barberiaNombre}
                </p>
              </div>
            </div>

            <nav
              aria-label="Secciones del panel"
              className="flex-1 space-y-4 overflow-y-auto"
            >
              {inicio ? (
                <NavLink
                  href={inicio.href}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors"
                  activeClassName="bg-brand-muted font-semibold text-brand-bright"
                  inactiveClassName="text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <InicioIcon className="size-4 shrink-0" aria-hidden="true" />
                  {inicio.label}
                </NavLink>
              ) : null}
              <PanelNavSections groups={groups} />
            </nav>

            <div className="space-y-2 border-t border-border pt-4">
              <p className="px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Página pública
              </p>
              <Link
                href={`/${slug}`}
                target="_blank"
                className="block truncate px-2 text-sm text-brand-bright hover:underline"
              >
                /{slug}
              </Link>
              <div className="[&_button]:w-full [&_button]:justify-center">
                <CopyLinkButton slug={slug} />
              </div>
            </div>
          </aside>

          <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur md:px-8">
              <div className="flex min-w-0 items-center gap-2">
                <PanelMobileDrawer
                  barberiaNombre={barberiaNombre}
                  barberiaLogoUrl={barberiaLogoUrl}
                  usuarioEmail={usuarioEmail}
                  slug={slug}
                  groups={groups}
                />
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground md:hidden">
                    Panel
                  </p>
                  <p className="truncate text-base font-semibold md:text-lg">
                    {barberiaNombre}
                  </p>
                </div>
              </div>
              <UserMenu email={usuarioEmail} themeClassName="panel-theme" />
            </header>

            <main className="w-full flex-1 px-4 pt-4 pb-28 md:px-8 md:py-8">
              <div className="stagger mx-auto w-full max-w-5xl space-y-6">
                {children}
              </div>
            </main>
          </div>

          <nav
            aria-label="Accesos rápidos"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          >
            <ul
              className="mx-auto grid max-w-md items-center"
              style={{
                gridTemplateColumns: `repeat(${primary.length}, minmax(0, 1fr))`,
              }}
            >
              {primary.map((item) => {
                const Icon = PANEL_ICONS[item.key];

                return (
                  <li key={item.key}>
                    <NavLink
                      href={item.href}
                      className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium"
                      activeClassName="text-brand-bright"
                      inactiveClassName="text-muted-foreground"
                    >
                      <Icon className="size-5" aria-hidden="true" />
                      {item.label}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>
          <AppToaster />
        </div>
      </NavigationFeedback>
    </UnsavedChangesProvider>
  );
}
