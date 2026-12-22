import { AlertTriangle, Info } from "lucide-react";

import type { AvisoTipo } from "@/lib/avisos";

export interface PublicAviso {
  id: string;
  texto: string;
  tipo: AvisoTipo;
}

interface PublicNoticesProps {
  avisos: readonly PublicAviso[];
}

export function PublicNotices({ avisos }: PublicNoticesProps) {
  if (avisos.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Avisos de la barbería"
      className="flex flex-col gap-2 px-4 pt-4"
    >
      {avisos.map((aviso) =>
        aviso.tipo === "importante" ? (
          <div
            key={aviso.id}
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-barber-red/60 bg-barber-red-muted px-3.5 py-3 text-sm shadow-xs"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-barber-red"
              aria-hidden="true"
            />
            <p className="font-medium whitespace-pre-line text-pretty">
              {aviso.texto}
            </p>
          </div>
        ) : (
          <div
            key={aviso.id}
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-brand/40 bg-brand-muted px-3.5 py-2.5 text-sm"
          >
            <Info
              className="mt-0.5 size-4 shrink-0 text-brand-bright"
              aria-hidden="true"
            />
            <p className="whitespace-pre-line text-pretty">{aviso.texto}</p>
          </div>
        )
      )}
    </section>
  );
}
