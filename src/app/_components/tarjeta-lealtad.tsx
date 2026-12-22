"use client";

import {
  Crown,
  Gift,
  Scissors,
  Sparkles,
  Star,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";

import { iniciales } from "@/lib/iniciales";
import { primerNombreCliente, progresoLealtad } from "@/lib/lealtad";
import { cn } from "@/lib/utils";

const ICONOS: Record<string, LucideIcon> = {
  tijeras: Scissors,
  estrella: Star,
  corona: Crown,
  destellos: Sparkles,
  premio: Gift,
  ticket: Ticket,
};

export interface TarjetaLealtadProps {
  barberiaNombre: string;
  logoUrl?: string | null;
  clienteNombre?: string | null;
  metaCortes: number;
  sellosSinCanjear: number;
  premioTexto: string;
  colorTarjeta: string;
  iconoSello: string;
  listoParaCanje?: boolean;
}

export function iconoSelloDe(id: string): LucideIcon {
  return ICONOS[id] ?? Scissors;
}

/**
 * Tarjeta visual de lealtad: rejilla de sellos con el icono y color elegidos,
 * premio destacado al final y estado "¡Premio listo!" al completar la meta.
 * Reutilizada por la vista previa del panel, la confirmación pública y la
 * página privada `/tarjeta/[token]`.
 */
export function TarjetaLealtad({
  barberiaNombre,
  logoUrl = null,
  clienteNombre = null,
  metaCortes,
  sellosSinCanjear,
  premioTexto,
  colorTarjeta,
  iconoSello,
  listoParaCanje,
}: TarjetaLealtadProps) {
  const progreso = progresoLealtad(sellosSinCanjear, metaCortes);
  const listo = listoParaCanje ?? progreso.listoParaCanje;
  const IconoSello = iconoSelloDe(iconoSello);

  const totalSlots = Math.max(0, Math.floor(metaCortes));
  const llenos = Math.min(totalSlots, progreso.sellosSinCanjear);

  return (
    <article
      className="overflow-hidden rounded-2xl border border-white/15 text-white shadow-lg"
      style={{
        background: `linear-gradient(135deg, ${colorTarjeta} 0%, #0b0c0e 150%)`,
      }}
      aria-label={`Tarjeta de lealtad de ${barberiaNombre}`}
    >
      <div className="space-y-4 p-4 sm:p-5">
        <header className="flex items-center gap-3">
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt=""
              width={44}
              height={44}
              unoptimized
              className="size-11 shrink-0 rounded-full border border-white/30 object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 text-sm font-semibold"
            >
              {iniciales(barberiaNombre)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">
              {barberiaNombre}
            </p>
            <p className="text-sm text-white/75">
              Tarjeta de lealtad
              {clienteNombre ? ` · ${primerNombreCliente(clienteNombre)}` : ""}
            </p>
          </div>
          <span className="shrink-0 text-sm font-semibold tabular-nums">
            {progreso.sellosSinCanjear} de {progreso.metaCortes}
          </span>
        </header>

        {listo ? (
          <p
            className="inline-flex items-center gap-1.5 rounded-full border border-status-confirmed/50 bg-status-confirmed-bg px-3 py-1 text-sm font-semibold text-status-confirmed"
            role="status"
          >
            <Gift className="size-4" aria-hidden="true" />
            ¡Premio listo!
          </p>
        ) : null}

        <div
          className="flex flex-wrap items-center gap-2"
          role="img"
          aria-label={`${progreso.sellosSinCanjear} de ${progreso.metaCortes} sellos`}
        >
          {Array.from({ length: totalSlots }, (_, indice) => {
            const lleno = indice < llenos;
            const esUltimoLleno = lleno && indice === llenos - 1;

            return (
              <span
                key={indice}
                aria-hidden="true"
                className={cn(
                  "flex size-10 items-center justify-center rounded-full border sm:size-11",
                  lleno
                    ? "border-white/60 bg-white/20 text-white"
                    : "border-dashed border-white/35 text-white/30",
                  esUltimoLleno && "sello-pop",
                )}
              >
                <IconoSello className="size-5" />
              </span>
            );
          })}

          <span className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-white/25 bg-black/30 px-3 py-2 text-sm font-semibold sm:w-auto">
            <Gift className="size-5 shrink-0" aria-hidden="true" />
            <span className="text-pretty">{premioTexto}</span>
          </span>
        </div>

        <p className="text-[11px] text-white/60">
          {listo
            ? "Muestra esta tarjeta en tu próxima visita para canjear tu premio."
            : `Te faltan ${progreso.faltan} corte(s) para tu premio.`}
        </p>
      </div>
    </article>
  );
}
