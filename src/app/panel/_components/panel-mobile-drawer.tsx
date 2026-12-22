"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { iniciales } from "@/lib/iniciales";
import type { NavGroup, PanelNavKey } from "@/lib/navigation";

import { CopyLinkButton } from "../copy-link-button";
import { PanelNavSections } from "./panel-nav-sections";

interface PanelMobileDrawerProps {
  barberiaNombre: string;
  barberiaLogoUrl: string | null;
  usuarioEmail: string;
  slug: string;
  groups: NavGroup<PanelNavKey>[];
}

/**
 * Menú móvil del panel: botón ☰ en la cabecera y drawer lateral agrupado.
 * Radix Dialog aporta el foco atrapado y devuelto, Escape, clic fuera, scroll
 * bloqueado y `role="dialog"`; los enlaces usan `NavLink`, que respeta la
 * confirmación de cambios sin guardar antes de cerrar el drawer.
 */
export function PanelMobileDrawer({
  barberiaNombre,
  barberiaLogoUrl,
  usuarioEmail,
  slug,
  groups,
}: PanelMobileDrawerProps) {
  const [open, setOpen] = useState(false);
  const cerrar = () => setOpen(false);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="Abrir menú de navegación"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95 md:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-slot="panel-drawer-overlay"
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px] md:hidden"
        />
        <DialogPrimitive.Content
          data-slot="panel-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
          className="panel-theme panel-drawer fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(20rem,calc(100vw-2.5rem))] max-w-sm flex-col border-r border-border bg-card text-card-foreground shadow-2xl outline-none md:hidden"
        >
          <div className="flex items-start gap-3 border-b border-border px-4 py-4 pr-14">
            {barberiaLogoUrl ? (
              <Image
                src={barberiaLogoUrl}
                alt=""
                width={44}
                height={44}
                unoptimized
                className="size-11 shrink-0 rounded-full border border-brand/60 bg-brand-muted object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-full border border-brand/60 bg-brand-muted text-sm font-semibold text-brand-bright"
              >
                {iniciales(barberiaNombre)}
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Panel
              </p>
              <DialogPrimitive.Title className="truncate text-base font-semibold">
                {barberiaNombre}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="truncate text-xs text-muted-foreground">
                {usuarioEmail}
              </DialogPrimitive.Description>
            </div>
          </div>

          <DialogPrimitive.Close asChild>
            <button
              type="button"
              aria-label="Cerrar menú"
              className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </DialogPrimitive.Close>

          <nav
            aria-label="Secciones del panel"
            className="flex-1 overflow-y-auto px-3 py-4"
          >
            <PanelNavSections groups={groups} onNavigate={cerrar} />
          </nav>

          <div className="space-y-2 border-t border-border px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Página pública
            </p>
            <div className="flex items-center gap-2">
              <Link
                href={`/${slug}`}
                target="_blank"
                className="flex min-h-11 min-w-0 flex-1 items-center truncate text-sm text-brand-bright hover:underline"
              >
                /{slug}
              </Link>
              <CopyLinkButton
                slug={slug}
                label="Copiar"
                showIcon
                className="min-h-11 shrink-0"
              />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
