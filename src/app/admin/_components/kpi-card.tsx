import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type KpiTone = "accent" | "success" | "warning" | "danger";

const TONE_CLASS: Record<KpiTone, string> = {
  accent: "text-brand-bright",
  success: "text-status-confirmed",
  warning: "text-status-noshow",
  danger: "text-status-cancelled",
};

interface KpiCardProps {
  label: string;
  sublabel: string;
  value: number;
  icon: LucideIcon;
  tone: KpiTone;
}

export function KpiCard({
  label,
  sublabel,
  value,
  icon: Icon,
  tone,
}: KpiCardProps) {
  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon
          className={cn("size-4 shrink-0", TONE_CLASS[tone])}
          aria-hidden="true"
        />
      </header>
      <div className="mt-4 space-y-1">
        <span className="block text-3xl font-bold tracking-tight tabular-nums">
          {value.toLocaleString("es-MX")}
        </span>
        <span className="block text-[11px] text-muted-foreground">
          {sublabel}
        </span>
      </div>
    </article>
  );
}
