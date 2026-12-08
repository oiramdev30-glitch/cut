"use client";

import { Check, Link as LinkIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CopyLinkButtonProps {
  slug: string;
  label?: string;
  copiadoLabel?: string;
  className?: string;
  showIcon?: boolean;
}

export function CopyLinkButton({
  slug,
  label = "Copiar enlace",
  copiadoLabel = "Copiado",
  className,
  showIcon = false,
}: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}/${slug}`;

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={copyLink}
      className={cn(className)}
    >
      {showIcon ? (
        copied ? (
          <Check className="text-status-confirmed" aria-hidden="true" />
        ) : (
          <LinkIcon className="text-brand-bright" aria-hidden="true" />
        )
      ) : null}
      {copied ? copiadoLabel : label}
    </Button>
  );
}
