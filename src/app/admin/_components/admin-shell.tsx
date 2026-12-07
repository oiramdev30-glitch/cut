import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { cerrarSesionAction } from "@/app/panel/actions";

interface AdminShellProps {
  usuarioEmail: string;
  children: ReactNode;
}

export function AdminShell({ usuarioEmail, children }: AdminShellProps) {
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Administración de la plataforma
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">Barberías</h1>
            <p className="text-sm text-muted-foreground">{usuarioEmail}</p>
            <Link
              href="/panel"
              className="inline-block text-sm text-muted-foreground hover:underline"
            >
              Ir a mi panel
            </Link>
          </div>
          <form action={cerrarSesionAction}>
            <Button type="submit" variant="outline" size="sm">
              Salir
            </Button>
          </form>
        </header>

        {children}
      </div>
    </main>
  );
}
