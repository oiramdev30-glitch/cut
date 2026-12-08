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
          <div className="h-10 w-1.5 rounded-full bg-muted" />
          <div className="h-5 w-32 animate-pulse rounded bg-muted" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-10 animate-pulse rounded-md bg-muted"
            />
          ))}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between border-b px-4 py-3 md:px-8">
          <div className="h-5 w-40 animate-pulse rounded bg-muted" />
          <div className="size-9 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4 md:px-8 md:py-8">
          {Array.from({ length: filas }, (_, index) => (
            <div
              key={index}
              className="h-40 animate-pulse rounded-xl border bg-card"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
