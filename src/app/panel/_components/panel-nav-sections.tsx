"use client";

import { LogOut } from "lucide-react";
import { useId, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { NavGroup, PanelNavKey } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import { NavLink } from "@/app/_components/nav-link";

import { cerrarSesionAction } from "../actions";
import { PANEL_ICONS } from "./panel-nav-icons";

interface PanelNavSectionsProps {
  groups: NavGroup<PanelNavKey>[];
  onNavigate?: () => void;
  className?: string;
}

/**
 * Título de sección no interactivo, compartido por el drawer móvil y el
 * sidebar de escritorio. Sin icono, sin fondo y alineado al borde del
 * contenedor para distinguirse de las opciones.
 */
function PanelNavGroupTitle({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <h3
      id={id}
      className="pb-1.5 text-[11px] font-medium tracking-widest text-muted-foreground/70 uppercase select-none"
    >
      {children}
    </h3>
  );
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
  const idBase = useId();

  return (
    <div className={cn(className)}>
      {groups.map((group, index) => {
        const headingId = `${idBase}-${group.key}`;

        return (
          <section
            key={group.key}
            role="group"
            aria-labelledby={headingId}
            className={cn(
              index > 0 && "mt-4 border-t border-border/60 pt-4"
            )}
          >
            <PanelNavGroupTitle id={headingId}>
              {group.label}
            </PanelNavGroupTitle>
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
