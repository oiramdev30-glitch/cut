"use client";

import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { NavGroup, PanelNavKey } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import { NavLink } from "@/app/_components/nav-link";

import { cerrarSesionAction } from "../actions";
import { PANEL_GROUP_ICONS, PANEL_ICONS } from "./panel-nav-icons";

interface PanelNavSectionsProps {
  groups: NavGroup<PanelNavKey>[];
  onNavigate?: () => void;
  className?: string;
}

/**
 * Secciones agrupadas compartidas por el sidebar de escritorio y el drawer
 * móvil. Recibe los grupos ya filtrados por rol desde `navigation.ts`.
 */
export function PanelNavSections({
  groups,
  onNavigate,
  className,
}: PanelNavSectionsProps) {
  return (
    <div className={cn("space-y-5", className)}>
      {groups.map((group) => {
        const GroupIcon = PANEL_GROUP_ICONS[group.key];

        return (
          <section key={group.key}>
            <h2 className="flex items-center gap-2 px-3 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              <GroupIcon className="size-3.5 shrink-0" aria-hidden="true" />
              {group.label}
            </h2>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = PANEL_ICONS[item.key];

                return (
                  <li key={item.key}>
                    <NavLink
                      href={item.href}
                      onNavigate={onNavigate}
                      className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors"
                      activeClassName="bg-brand-muted font-semibold text-brand-bright"
                      inactiveClassName="text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {item.label}
                    </NavLink>
                  </li>
                );
              })}
              {group.key === "cuenta" ? (
                <li>
                  <form action={cerrarSesionAction}>
                    <Button
                      type="submit"
                      variant="ghost"
                      className="min-h-11 w-full justify-start gap-3 rounded-xl px-3 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <LogOut className="size-4 shrink-0" aria-hidden="true" />
                      Salir
                    </Button>
                  </form>
                </li>
              ) : null}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
