"use client";

import Link from "next/link";
import { useState } from "react";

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

import { cerrarSesionAction } from "@/app/panel/actions";

import { NavLink } from "./nav-link";

interface MobileMoreProps {
  items: NavItem[];
  usuarioEmail: string;
  panelHref?: string;
}

export function MobileMore({ items, usuarioEmail, panelHref }: MobileMoreProps) {
  const [open, setOpen] = useState(false);
  const cerrar = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-xs text-muted-foreground"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16" />
            <path d="M4 12h16" />
            <path d="M4 17h16" />
          </svg>
          Más
        </button>
      </DialogTrigger>
      <DialogContent className="inset-x-0 top-auto bottom-0 left-0 max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-t-2xl rounded-b-none pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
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
