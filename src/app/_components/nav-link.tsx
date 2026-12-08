"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { esRutaActiva } from "@/lib/navigation";
import { cn } from "@/lib/utils";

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
  const activa = esRutaActiva(pathname, href);

  return (
    <Link
      href={href}
      prefetch
      aria-current={activa ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        className,
        activa ? activeClassName : inactiveClassName
      )}
    >
      {children}
    </Link>
  );
}
