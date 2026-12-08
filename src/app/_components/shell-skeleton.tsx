import { Skeleton } from "./skeleton";

interface ShellSkeletonProps {
  filas?: number;
}

export function ShellSkeleton({ filas = 2 }: ShellSkeletonProps) {
  return (
    <div
      className="panel-theme min-h-dvh w-full overflow-x-hidden bg-background text-foreground md:flex"
      aria-hidden="true"
    >
      <div className="hidden border-r border-border px-4 py-6 md:block md:w-64 md:shrink-0">
        <div className="mb-6 flex items-center gap-3 px-2">
          <Skeleton className="h-10 w-1.5 rounded-full" />
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-10 rounded-xl" />
          ))}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between border-b border-border px-4 py-3 md:px-8">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="size-9 rounded-full" />
        </div>
        <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4 md:px-8 md:py-8">
          {Array.from({ length: filas }, (_, index) => (
            <Skeleton key={index} className="h-40 rounded-2xl" />
          ))}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-2 px-2 py-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-12 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
