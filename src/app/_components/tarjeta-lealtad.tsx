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
  className?: string;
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
  className,
}: TarjetaLealtadProps) {
  const progreso = progresoLealtad(sellosSinCanjear, metaCortes);
  const listo = listoParaCanje ?? progreso.listoParaCanje;
  const IconoSello = iconoSelloDe(iconoSello);

  const totalSlots = Math.max(0, Math.floor(metaCortes));
  const llenos = Math.min(totalSlots, progreso.sellosSinCanjear);
  const porcentaje = totalSlots > 0 ? (llenos / totalSlots) * 100 : 0;

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-[20px] border border-white/15 text-white shadow-lg",
        className,
      )}
      style={{
        background: `linear-gradient(135deg, ${colorTarjeta} 0%, color-mix(in srgb, ${colorTarjeta} 45%, #0b0c0e) 100%)`,
      }}
      aria-label={`Tarjeta de lealtad de ${barberiaNombre}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.18),transparent_55%)]"
      />
      <div className="relative space-y-4 p-4 sm:p-5">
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
          <span className="shrink-0 rounded-full bg-black/30 px-2.5 py-1 text-sm font-semibold tabular-nums">
            {progreso.sellosSinCanjear} de {progreso.metaCortes}
          </span>
        </header>

        <div
          className="h-1.5 overflow-hidden rounded-full bg-white/20"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={progreso.metaCortes}
          aria-valuenow={Math.min(progreso.sellosSinCanjear, progreso.metaCortes)}
          aria-label="Progreso de la tarjeta"
        >
          <div
            className="h-full rounded-full bg-white transition-[width] duration-500"
            style={{ width: `${porcentaje}%` }}
          />
        </div>

        {listo ? (
          <p
            className="premio-destello inline-flex items-center gap-1.5 rounded-full border border-status-confirmed/50 bg-status-confirmed-bg px-3 py-1 text-sm font-semibold text-status-confirmed"
            role="status"
          >
            <Sparkles className="size-4" aria-hidden="true" />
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
                  "flex size-11 items-center justify-center rounded-full border transition-all duration-300 sm:size-12",
                  lleno
                    ? "scale-100 border-white/60 bg-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                    : "border-dashed border-white/35 text-white/30",
                  esUltimoLleno && "sello-pop",
                )}
              >
                <IconoSello className="size-5 sm:size-6" />
              </span>
            );
          })}

          <span className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl border-2 border-white/80 bg-black/35 px-3 py-2 text-sm font-semibold shadow-[0_0_0_3px_rgba(255,255,255,0.12)] sm:w-auto">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0b0c0e]"
            >
              <Gift className="size-4" />
            </span>
            <span className="text-pretty">{premioTexto}</span>
          </span>
        </div>

        <p className="text-[11px] text-white/65">
          {listo
            ? "Muestra esta tarjeta en tu próxima visita para canjear tu premio."
            : progreso.sellosSinCanjear === 0
              ? "Aún sin sellos: tu primer corte completado suma el primero."
              : `Te faltan ${progreso.faltan} corte(s) para tu premio.`}
        </p>
      </div>
    </article>
  );
}
