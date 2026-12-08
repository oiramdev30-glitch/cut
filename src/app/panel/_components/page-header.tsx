import type { ReactNode } from "react";

interface PanelPageHeaderProps {
  title: string;
  description?: string;
  children?: ReactNode;
}

export function PanelPageHeader({
  title,
  description,
  children,
}: PanelPageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {title}
        </h1>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </header>
  );
}
