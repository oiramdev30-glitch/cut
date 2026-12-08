import { Suspense } from "react";
import type { ReactNode } from "react";

import { ShellSkeleton } from "@/app/_components/shell-skeleton";

import { AdminGuard } from "./_lib/admin-guard";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton filas={2} />}>
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}
