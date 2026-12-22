"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { hrefAgenda, type AgendaVista } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Radix Select no admite valores vacíos; este centinela es "sin filtro". */
const SIN_BARBERO = "__todos";

interface AgendaToolbarProps {
  fecha: string;
  vista: AgendaVista;
  barberoId?: string;
  anterior: string;
  siguiente: string;
  hoy: string;
  barberos: { id: string; nombre: string }[];
  barberoFijo?: boolean;
}

export function AgendaToolbar({
  fecha,
  vista,
  barberoId,
  anterior,
  siguiente,
  hoy,
  barberos,
  barberoFijo = false,
}: AgendaToolbarProps) {
  const router = useRouter();

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Button asChild variant="outline" size="icon">
          <Link href={hrefAgenda(anterior, vista, barberoId)} aria-label="Anterior">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </Link>
        </Button>

        <DatePicker
          aria-label="Fecha"
          hoy={hoy}
          value={fecha}
          className="min-w-0 flex-1"
          onChange={(valor) => {
            if (valor) {
              router.push(hrefAgenda(valor, vista, barberoId));
            }
          }}
        />

        <Button asChild variant="outline" size="icon">
          <Link
            href={hrefAgenda(siguiente, vista, barberoId)}
            aria-label="Siguiente"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Link>
        </Button>

        <Button asChild variant="outline" size="sm">
          <Link href={hrefAgenda(hoy, vista, barberoId)}>Hoy</Link>
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <div className="inline-flex shrink-0 rounded-md border bg-card p-1">
          <Link
            href={hrefAgenda(fecha, "dia", barberoId)}
            aria-current={vista === "dia" ? "page" : undefined}
            className={cn(
              "rounded px-3 py-1 text-sm transition-colors",
              vista === "dia"
                ? "bg-accent font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Día
          </Link>
          <Link
            href={hrefAgenda(fecha, "semana", barberoId)}
            aria-current={vista === "semana" ? "page" : undefined}
            className={cn(
              "rounded px-3 py-1 text-sm transition-colors",
              vista === "semana"
                ? "bg-accent font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Semana
          </Link>
        </div>

        {!barberoFijo && barberos.length > 0 ? (
          <Select
            value={barberoId ?? SIN_BARBERO}
            onValueChange={(valor) => {
              router.push(
                hrefAgenda(fecha, vista, valor === SIN_BARBERO ? undefined : valor),
              );
            }}
          >
            <SelectTrigger aria-label="Barbero" className="min-w-0 flex-1">
              <SelectValue placeholder="Todos los barberos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SIN_BARBERO}>Todos los barberos</SelectItem>
              {barberos.map((barbero) => (
                <SelectItem key={barbero.id} value={barbero.id}>
                  {barbero.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
      </div>
    </div>
  );
}
