interface ShellSkeletonProps {
  filas?: number;
}

export function ShellSkeleton({ filas = 2 }: ShellSkeletonProps) {
  return (
    <div
      className="panel-theme min-h-dvh bg-background text-foreground md:grid md:grid-cols-[17rem_minmax(0,1fr)]"
      aria-hidden="true"
    >
      <div className="hidden border-r border-border px-4 py-6 md:block">
        <div className="mb-6 h-5 w-32 animate-pulse rounded bg-muted" />
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-10 animate-pulse rounded-md bg-muted"
            />
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between border-b px-4 py-3 md:px-8">
          <div className="h-5 w-40 animate-pulse rounded bg-muted" />
          <div className="size-9 animate-pulse rounded-full bg-muted" />
        </div>
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4 md:px-8 md:py-8">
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
