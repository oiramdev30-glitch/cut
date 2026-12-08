import { Suspense } from "react";
import type { ReactNode } from "react";

import { ShellSkeleton } from "@/app/_components/shell-skeleton";

import { PanelGuard } from "./_lib/panel-guard";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton filas={2} />}>
      <PanelGuard>{children}</PanelGuard>
    </Suspense>
  );
}
