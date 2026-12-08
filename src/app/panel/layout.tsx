import { Suspense } from "react";
import type { ReactNode } from "react";

import { PanelGuard } from "./_lib/panel-guard";

function PanelSkeleton() {
  return (
    <main
      className="panel-theme min-h-dvh bg-background px-4 py-8 text-foreground sm:py-12"
      aria-hidden="true"
    >
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-md bg-muted" />
        <div className="h-48 animate-pulse rounded-xl border bg-card" />
        <div className="h-48 animate-pulse rounded-xl border bg-card" />
      </div>
    </main>
  );
}

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <PanelGuard>{children}</PanelGuard>
    </Suspense>
  );
}
