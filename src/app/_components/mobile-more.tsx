"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import { cerrarSesionAction } from "@/app/panel/actions";

import { NavLink } from "./nav-link";

interface MobileMoreProps {
  items: NavItem[];
  usuarioEmail: string;
  panelHref?: string;
  icon?: ReactNode;
  label?: string;
  themeClassName?: string;
}

export function MobileMore({
  items,
  usuarioEmail,
  panelHref,
  icon,
  label = "Más",
  themeClassName,
}: MobileMoreProps) {
  const [open, setOpen] = useState(false);
  const cerrar = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted-foreground"
        >
          {icon}
          {label}
        </button>
      </DialogTrigger>
      <DialogContent
        className={cn(
          "inset-x-0 top-auto bottom-0 left-0 max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-t-2xl rounded-b-none pb-[calc(env(safe-area-inset-bottom)+1.25rem)]",
          themeClassName
        )}
      >
        <DialogHeader>
          <DialogTitle>Más opciones</DialogTitle>
          <DialogDescription className="break-all">
            {usuarioEmail}
          </DialogDescription>
        </DialogHeader>

        {items.length > 0 ? (
          <nav aria-label="Más secciones">
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.key}>
                  <NavLink
                    href={item.href}
                    onNavigate={cerrar}
                    className="flex h-12 items-center rounded-md px-3 text-sm transition-colors hover:bg-accent"
                    activeClassName="bg-accent font-medium text-foreground"
                    inactiveClassName="text-foreground/80"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        <div className="space-y-2">
          {panelHref ? (
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href={panelHref} onClick={cerrar}>
                Ir a mi panel
              </Link>
            </Button>
          ) : null}
          <form action={cerrarSesionAction}>
            <Button type="submit" variant="outline" className="w-full">
              Salir
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
