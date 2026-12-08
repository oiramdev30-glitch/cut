import { TrendingUp } from "lucide-react";

import type { AdminResumenSemana } from "@/server/queries/admin";

const ETIQUETAS = ["Hace 4 sem", "Hace 3 sem", "Hace 2 sem", "Última sem"];

interface CitasSemanaChartProps {
  semanas: AdminResumenSemana[];
}

export function CitasSemanaChart({ semanas }: CitasSemanaChartProps) {
  const maximo = Math.max(1, ...semanas.map((semana) => semana.total));
  const total = semanas.reduce((suma, semana) => suma + semana.total, 0);

  return (
    <section aria-label="Citas por semana">
      <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
        <header className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold">Citas por semana</h2>
            <p className="text-sm text-muted-foreground">
              Últimas 4 semanas · totales agregados
            </p>
          </div>
          <TrendingUp
            className="size-4 shrink-0 text-brand-bright"
            aria-hidden="true"
          />
        </header>

        {total === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Aún no hay citas registradas en las últimas 4 semanas.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="grid h-36 grid-cols-4 items-end gap-3 border-b border-border pb-2">
              {semanas.map((semana, indice) => {
                const altura = Math.round((semana.total / maximo) * 100);
                const esActual = indice === semanas.length - 1;

                return (
                  <div
                    key={semana.inicio}
                    className="flex h-full flex-col items-center justify-end gap-1"
                  >
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {semana.total}
                    </span>
                    <div
                      className={
                        esActual
                          ? "bar-grow w-full max-w-9 rounded-t-md bg-brand"
                          : "bar-grow w-full max-w-9 rounded-t-md border border-brand-bright/40 bg-brand-muted"
                      }
                      style={{
                        height: `${semana.total > 0 ? Math.max(altura, 6) : 0}%`,
                        animationDelay: `${indice * 70}ms`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-4 gap-3 text-center">
              {semanas.map((semana, indice) => (
                <span
                  key={semana.inicio}
                  className={
                    indice === semanas.length - 1
                      ? "text-[11px] tabular-nums text-brand-bright"
                      : "text-[11px] tabular-nums text-muted-foreground"
                  }
                >
                  {ETIQUETAS[indice] ?? `Semana ${indice + 1}`}
                </span>
              ))}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
