"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

import { esRutaActiva } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import {
  LinkStatusWatcher,
  useNavigationFeedback,
} from "./navigation-feedback";
import { useUnsavedChanges } from "./unsaved-changes";

interface NavLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  activeClassName?: string;
  inactiveClassName?: string;
  onNavigate?: () => void;
}

export function NavLink({
  href,
  children,
  className,
  activeClassName,
  inactiveClassName,
  onNavigate,
}: NavLinkProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { pendingHref, setPendingHref } = useNavigationFeedback();
  const { hayCambios, solicitarNavegacion } = useUnsavedChanges();
  const activa = esRutaActiva(pathname, href) || pendingHref === href;

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    if (hayCambios) {
      event.preventDefault();
      solicitarNavegacion(() => {
        setPendingHref(href);
        onNavigate?.();
        router.push(href);
      });
      return;
    }

    setPendingHref(href);
    onNavigate?.();
  }

  return (
    <Link
      href={href}
      prefetch
      aria-current={activa ? "page" : undefined}
      onClick={handleClick}
      className={cn(
        className,
        activa ? activeClassName : inactiveClassName
      )}
    >
      {children}
      <LinkStatusWatcher href={href} />
    </Link>
  );
}
