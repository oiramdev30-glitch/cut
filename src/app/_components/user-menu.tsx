"use client";

import { LogOut } from "lucide-react";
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
import { cn } from "@/lib/utils";

import { cerrarSesionAction } from "@/app/panel/actions";

interface UserMenuProps {
  email: string;
  panelHref?: string;
  themeClassName?: string;
}

function iniciales(email: string): string {
  const local = email.split("@")[0] ?? "";
  const letras = local.replace(/[^a-zA-Z0-9]/g, "");
  return (letras.slice(0, 2) || "?").toUpperCase();
}

export function UserMenu({ email, panelHref, themeClassName }: UserMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-xs font-semibold tracking-wide transition-colors hover:bg-accent"
        >
          <span aria-hidden="true">{iniciales(email)}</span>
          <span className="sr-only">Abrir menú de cuenta</span>
        </button>
      </DialogTrigger>
      <DialogContent className={cn("max-w-sm", themeClassName)}>
        <DialogHeader>
          <DialogTitle>Tu cuenta</DialogTitle>
          <DialogDescription className="break-all">{email}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {panelHref ? (
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href={panelHref} onClick={() => setOpen(false)}>
                Ir a mi panel
              </Link>
            </Button>
          ) : null}
          <form action={cerrarSesionAction}>
            <Button
              type="submit"
              variant="outline"
              className="w-full justify-start"
            >
              <LogOut aria-hidden="true" />
              Salir
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
