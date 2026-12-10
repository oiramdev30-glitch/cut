"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

interface CopyPathButtonProps {
  path: string;
  label?: string;
  copiadoLabel?: string;
}

export function CopyPathButton({
  path,
  label = "Copiar enlace",
  copiadoLabel = "Copiado",
}: CopyPathButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${path}`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button type="button" onClick={copiar} className="shrink-0">
      {copied ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
      {copied ? copiadoLabel : label}
    </Button>
  );
}
