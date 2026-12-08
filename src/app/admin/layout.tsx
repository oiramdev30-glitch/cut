import { Suspense } from "react";
import type { ReactNode } from "react";

import { AdminGuard } from "./_lib/admin-guard";

function AdminSkeleton() {
  return (
    <main className="min-h-dvh bg-muted/30 px-4 py-8 sm:py-12" aria-hidden="true">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-md bg-muted" />
        <div className="h-48 animate-pulse rounded-xl border bg-card" />
        <div className="h-48 animate-pulse rounded-xl border bg-card" />
      </div>
    </main>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminGuard>{children}</AdminGuard>
    </Suspense>
  );
}
