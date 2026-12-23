"use client";

import {
  Check,
  Flag,
  Gift,
  Loader2,
  Percent,
  Power,
  Scissors,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import { iconoSelloDe, TarjetaLealtad } from "@/app/_components/tarjeta-lealtad";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ResultadoPaso } from "@/lib/borrador";
import {
  LEALTAD_COLORES_SUGERIDOS,
  LEALTAD_ICONOS,
  LEALTAD_META_OPCIONES,
  textoPremioLealtad,
  type LealtadPremio,
} from "@/lib/lealtad";
import {
  META_OTRO,
  borradorPromocionInicial,
  guardarPromocionBorrador,
  metaEfectivaBorrador,
  sonIgualesPromocion,
  type AccionesGuardadoPromocion,
  type BorradorPromocion,
  type PromocionGuardadaInicial,
} from "@/lib/lealtad-borrador";
import { esHexValido } from "@/lib/marca";
import { cn } from "@/lib/utils";

import {
  FormularioConBarra,
  type EstadoFormularioBorrador,
  type ResultadoGuardarBorrador,
} from "../_components/formulario-con-barra";
import { activarLealtadAction, guardarLealtadAction } from "./actions";

const SIN_SERVICIO = "__ninguno";

export interface PromocionConfigInicial extends PromocionGuardadaInicial {
  creada: boolean;
}

interface PromocionesFormProps {
  config: PromocionConfigInicial | null;
  serviciosIds: string[];
  servicios: { id: string; nombre: string }[];
  barberiaNombre: string;
  logoUrl: string | null;
}

const accionesPromocion: AccionesGuardadoPromocion = {
  actualizar: async (campos) => {
    const formData = new FormData();
    formData.set("activa", String(campos.activa));
    formData.set("metaCortes", String(campos.metaCortes));
    formData.set("premioTipo", campos.premioTipo);
    formData.set("premioServicioId", campos.premioServicioId ?? "");
    formData.set(
      "premioPorcentaje",
      campos.premioPorcentaje === null ? "" : String(campos.premioPorcentaje),
    );
    formData.set("premioTexto", campos.premioTexto ?? "");
    formData.set("serviciosCuentan", campos.serviciosCuentan);
    for (const servicioId of campos.serviciosIds) {
      formData.append("servicioLealtad", servicioId);
    }
    formData.set("colorTarjeta", campos.colorTarjeta);
    formData.set("iconoSello", campos.iconoSello);

    const resultado = await guardarLealtadAction({}, formData);
    if (!resultado.ok) {
      const paso: ResultadoPaso<undefined> = {
        ok: false,
        error: resultado.error ?? "No pudimos guardar la configuración.",
      };
      return paso;
    }

    return { ok: true };
  },
};

function guardarPromocion(
  borrador: BorradorPromocion,
  guardado: BorradorPromocion,
): Promise<ResultadoGuardarBorrador<BorradorPromocion>> {
  return guardarPromocionBorrador({
    borrador,
    guardado,
    acciones: accionesPromocion,
  });
}

function premioDeBorrador(
  borrador: BorradorPromocion,
  servicios: { id: string; nombre: string }[],
): LealtadPremio {
  const esGratis = borrador.premioTipo === "servicio_gratis";
  const porcentaje = Number(borrador.premioPorcentaje.trim());

  return {
    tipo: esGratis ? "servicio_gratis" : "descuento_porcentaje",
    porcentaje: esGratis
      ? null
      : Number.isFinite(porcentaje)
        ? porcentaje
        : null,
    servicioId: esGratis ? borrador.premioServicioId || null : null,
    servicioNombre: esGratis
      ? (servicios.find((servicio) => servicio.id === borrador.premioServicioId)
          ?.nombre ?? null)
      : null,
    texto: borrador.premioTexto.trim() || null,
  };
}

/**
 * Fila de módulos de Promociones: la tarjeta de lealtad es el módulo
 * actual; "Precios temporales" queda atenuado como próximamente. La
 * estructura admite sumar tarjetas sin rediseñar la pantalla.
 */
function ModulosFila({ lealtadActiva }: { lealtadActiva: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3" aria-label="Módulos de promociones">
      <div
        aria-current="page"
        className="rounded-2xl border border-brand/50 bg-brand-muted p-3"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="flex size-10 items-center justify-center rounded-full bg-brand/25 text-brand-bright">
            <Gift className="size-5" aria-hidden="true" />
          </span>
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 text-[11px] font-medium",
              lealtadActiva
                ? "border-status-confirmed/50 bg-status-confirmed-bg text-status-confirmed"
                : "border-border bg-secondary text-muted-foreground",
            )}
          >
            {lealtadActiva ? "Activa" : "Apagada"}
          </span>
        </div>
        <p className="mt-2 text-sm font-semibold">Tarjeta de lealtad</p>
        <p className="text-xs text-muted-foreground">
          Sellos por corte y premio al completar.
        </p>
      </div>

      <div
        aria-disabled="true"
        className="rounded-2xl border border-border bg-card p-3 opacity-60"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Percent className="size-5" aria-hidden="true" />
          </span>
          <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            Próximamente
          </span>
        </div>
        <p className="mt-2 text-sm font-semibold">Precios temporales</p>
        <p className="text-xs text-muted-foreground">
          Descuentos por temporada, muy pronto.
        </p>
      </div>
    </div>
  );
}

const PASOS_HERO = [
  { icono: Scissors, texto: "Sellan en cada corte" },
  { icono: Flag, texto: "Completan la meta" },
  { icono: Gift, texto: "Canjean su premio" },
] as const;

export function PromocionesForm({
  config,
  serviciosIds,
  servicios,
  barberiaNombre,
  logoUrl,
}: PromocionesFormProps) {
  const router = useRouter();
  const [activando, startActivar] = useTransition();

  if (!config?.activa) {
    const premioEjemplo: LealtadPremio = config
      ? {
          tipo: config.premioTipo as LealtadPremio["tipo"],
          porcentaje: config.premioPorcentaje,
          servicioId: config.premioServicioId,
          servicioNombre: config.premioServicioId
            ? (servicios.find((s) => s.id === config.premioServicioId)?.nombre ??
              null)
            : null,
          texto: config.premioTexto,
        }
      : {
          tipo: "descuento_porcentaje",
          porcentaje: 10,
          servicioId: null,
          servicioNombre: null,
          texto: null,
        };

    function activar() {
      startActivar(async () => {
        const resultado = await activarLealtadAction();
        if (!resultado.ok) {
          toast.error(
            resultado.error ?? "No pudimos activar la tarjeta de lealtad.",
          );
          return;
        }
        toast.success("Tarjeta de lealtad activada.");
        router.refresh();
      });
    }

    return (
      <div className="space-y-4">
        <ModulosFila lealtadActiva={false} />

        <Card className="relative overflow-hidden">
          <CardContent className="space-y-6 px-4 pt-8 pb-6 sm:px-6">
            <div className="space-y-3 text-center">
              <div className="relative mx-auto size-20">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-brand/30 blur-xl"
                />
                <span className="relative flex size-20 items-center justify-center rounded-full border border-brand/50 bg-brand-muted text-brand-bright">
                  <Gift className="size-9" aria-hidden="true" />
                </span>
              </div>
              <h2 className="text-xl font-semibold text-balance">
                Premia a tus clientes frecuentes
              </h2>
              <p className="mx-auto max-w-md text-sm text-pretty text-muted-foreground">
                Una tarjeta de sellos: cada corte suma y el premio llega
                solo al completar la meta.
              </p>
            </div>

            <ol className="mx-auto grid max-w-md grid-cols-3 gap-2">
              {PASOS_HERO.map((paso) => (
                <li
                  key={paso.texto}
                  className="flex flex-col items-center gap-2 text-center"
                >
                  <span className="flex size-11 items-center justify-center rounded-full border border-brand/40 bg-brand-muted text-brand-bright">
                    <paso.icono className="size-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs leading-tight font-medium text-pretty">
                    {paso.texto}
                  </span>
                </li>
              ))}
            </ol>

            <div className="text-center">
              <Button
                type="button"
                onClick={activar}
                disabled={activando}
                className="min-h-12 w-full px-6 sm:w-auto"
                aria-busy={activando}
              >
                {activando ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Power className="size-4" aria-hidden="true" />
                )}
                {activando ? "Activando..." : "Activar tarjeta"}
              </Button>
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <p className="text-center text-[11px] font-medium tracking-widest text-muted-foreground uppercase">
                Así la verán tus clientes
              </p>
              <div className="px-1 py-2">
                <TarjetaLealtad
                  className="-rotate-1 shadow-2xl"
                  barberiaNombre={barberiaNombre}
                  logoUrl={logoUrl}
                  metaCortes={config?.metaCortes ?? 10}
                  sellosSinCanjear={Math.min(3, config?.metaCortes ?? 10)}
                  premioTexto={textoPremioLealtad(premioEjemplo)}
                  colorTarjeta={config?.colorTarjeta ?? "#2563eb"}
                  iconoSello={config?.iconoSello ?? "tijeras"}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ModulosFila lealtadActiva />
      <FormularioConBarra
        valorInicial={borradorPromocionInicial({
          ...config,
          serviciosIds,
        })}
        sonIguales={sonIgualesPromocion}
        guardar={guardarPromocion}
        destinoRegreso="/panel"
        mensajeExito="Promoción guardada."
      >
        {(estado) => (
          <PromocionCampos
            estado={estado}
            servicios={servicios}
            barberiaNombre={barberiaNombre}
            logoUrl={logoUrl}
            metaGuardada={config.metaCortes}
          />
        )}
      </FormularioConBarra>
    </div>
  );
}

interface PromocionCamposProps {
  estado: EstadoFormularioBorrador<BorradorPromocion>;
  servicios: { id: string; nombre: string }[];
  barberiaNombre: string;
  logoUrl: string | null;
  metaGuardada: number;
}

function PromocionCampos({
  estado,
  servicios,
  barberiaNombre,
  logoUrl,
  metaGuardada,
}: PromocionCamposProps) {
  const { borrador, setBorrador } = estado;
  const [confirmarApagar, setConfirmarApagar] = useState(false);

  function actualizar(campo: keyof BorradorPromocion, valor: string | boolean) {
    setBorrador((previo) => ({ ...previo, [campo]: valor }));
  }

  function alternarServicio(servicioId: string, marcado: boolean) {
    setBorrador((previo) => ({
      ...previo,
      serviciosIds: marcado
        ? [...previo.serviciosIds, servicioId].sort()
        : previo.serviciosIds.filter((id) => id !== servicioId),
    }));
  }

  function alternarActiva() {
    if (borrador.activa) {
      setConfirmarApagar(true);
      return;
    }
    actualizar("activa", true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void estado.guardarCambios();
  }

  const metaEfectiva = metaEfectivaBorrador(borrador);
  const metaVista = Number.isFinite(metaEfectiva)
    ? Math.min(50, Math.max(2, Math.round(metaEfectiva)))
    : metaGuardada;
  const premio = premioDeBorrador(borrador, servicios);
  const esGratis = borrador.premioTipo === "servicio_gratis";
  const colorValido = esHexValido(borrador.colorTarjeta);

  const claseSegmento = (activo: boolean) =>
    cn(
      "min-h-11 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
      activo
        ? "bg-brand text-white shadow-sm"
        : "text-muted-foreground hover:text-foreground",
    );

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <aside className="order-1 space-y-2 lg:order-2 lg:sticky lg:top-24">
          <p className="text-sm font-medium">Vista previa en vivo</p>
          <TarjetaLealtad
            barberiaNombre={barberiaNombre}
            logoUrl={logoUrl}
            clienteNombre="Tu cliente"
            metaCortes={metaVista}
            sellosSinCanjear={Math.min(3, metaVista)}
            premioTexto={textoPremioLealtad(premio)}
            colorTarjeta={colorValido ? borrador.colorTarjeta : "#2563eb"}
            iconoSello={borrador.iconoSello}
          />
          <p className="text-xs text-muted-foreground">
            Ejemplo con 3 sellos. Tus clientes ven su progreso real.
          </p>
        </aside>

        <form
          onSubmit={handleSubmit}
          className="order-2 space-y-6 lg:order-1"
        >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-3">
              <span>Tarjeta activa</span>
              <button
                type="button"
                role="switch"
                aria-checked={borrador.activa}
                aria-label="Tarjeta activa"
                disabled={estado.guardando}
                onClick={alternarActiva}
                className={cn(
                  "relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border border-border transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
                  borrador.activa ? "bg-brand" : "bg-secondary",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none block size-6 rounded-full bg-white shadow transition-transform",
                    borrador.activa ? "translate-x-7" : "translate-x-1",
                  )}
                />
              </button>
            </CardTitle>
            <CardDescription>
              Si la apagas, tus clientes dejan de ver la tarjeta y no se
              sellan nuevas citas. <strong>Tus datos se conservan.</strong>
            </CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Meta</CardTitle>
            <CardDescription>
              Cortes completados que el cliente necesita para su premio.
              Cambiarla no borra sellos ni canjes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Meta de cortes"
            >
              {LEALTAD_META_OPCIONES.map((meta) => {
                const activo = borrador.metaOpcion === String(meta);
                return (
                  <button
                    key={meta}
                    type="button"
                    aria-pressed={activo}
                    disabled={estado.guardando}
                    onClick={() => actualizar("metaOpcion", String(meta))}
                    className={cn(
                      "min-h-11 min-w-16 flex-1 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:flex-none",
                      activo
                        ? "border-brand bg-brand text-white"
                        : "border-border bg-secondary text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {meta} cortes
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={borrador.metaOpcion === META_OTRO}
                disabled={estado.guardando}
                onClick={() => actualizar("metaOpcion", META_OTRO)}
                className={cn(
                  "min-h-11 min-w-16 flex-1 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:flex-none",
                  borrador.metaOpcion === META_OTRO
                    ? "border-brand bg-brand text-white"
                    : "border-border bg-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                Otro
              </button>
            </div>

            {borrador.metaOpcion === META_OTRO ? (
              <div className="space-y-2">
                <Label htmlFor="lealtad-meta-otro">Tu meta (2 a 50)</Label>
                <Input
                  id="lealtad-meta-otro"
                  type="number"
                  inputMode="numeric"
                  min={2}
                  max={50}
                  value={borrador.metaOtro}
                  onChange={(event) =>
                    actualizar("metaOtro", event.target.value)
                  }
                  placeholder="Ej. 12"
                  disabled={estado.guardando}
                  className="min-h-11"
                />
                <p className="text-xs text-muted-foreground">
                  Un número entero entre 2 y 50 cortes.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Premio</CardTitle>
            <CardDescription>
              Lo que recibe el cliente al completar la meta.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              role="radiogroup"
              aria-label="Tipo de premio"
              className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary p-1"
            >
              <button
                type="button"
                role="radio"
                aria-checked={esGratis}
                disabled={estado.guardando}
                onClick={() => actualizar("premioTipo", "servicio_gratis")}
                className={claseSegmento(esGratis)}
              >
                Servicio gratis
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!esGratis}
                disabled={estado.guardando}
                onClick={() =>
                  actualizar("premioTipo", "descuento_porcentaje")
                }
                className={claseSegmento(!esGratis)}
              >
                Descuento %
              </button>
            </div>

            {esGratis ? (
              <div className="space-y-2">
                <Label htmlFor="lealtad-premio-servicio">Servicio gratis</Label>
                <Select
                  value={borrador.premioServicioId || SIN_SERVICIO}
                  onValueChange={(valor) =>
                    actualizar(
                      "premioServicioId",
                      valor === SIN_SERVICIO ? "" : valor,
                    )
                  }
                  disabled={estado.guardando}
                >
                  <SelectTrigger id="lealtad-premio-servicio">
                    <SelectValue placeholder="Elige el servicio" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SIN_SERVICIO}>
                      Elige el servicio
                    </SelectItem>
                    {servicios.map((servicio) => (
                      <SelectItem key={servicio.id} value={servicio.id}>
                        {servicio.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Esa cita premiada queda sin costo al canjear.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="lealtad-premio-porcentaje">
                  Porcentaje de descuento (1 a 100)
                </Label>
                <Input
                  id="lealtad-premio-porcentaje"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  value={borrador.premioPorcentaje}
                  onChange={(event) =>
                    actualizar("premioPorcentaje", event.target.value)
                  }
                  placeholder="Ej. 20"
                  disabled={estado.guardando}
                  className="min-h-11"
                />
                <p className="text-xs text-muted-foreground">
                  Se aplica sobre el total de la cita al canjear.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="lealtad-premio-texto">
                Texto del premio (opcional)
              </Label>
              <Input
                id="lealtad-premio-texto"
                value={borrador.premioTexto}
                onChange={(event) =>
                  actualizar("premioTexto", event.target.value)
                }
                maxLength={80}
                placeholder={textoPremioLealtad(premio)}
                disabled={estado.guardando}
                className="min-h-11"
              />
              <p className="text-xs text-muted-foreground tabular-nums">
                {borrador.premioTexto.trim().length}/80. Si lo dejas vacío se
                muestra el texto calculado.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Servicios que cuentan</CardTitle>
            <CardDescription>
              Solo cuentan las citas completadas de estos servicios.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              role="radiogroup"
              aria-label="Servicios que cuentan"
              className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-secondary p-1"
            >
              <button
                type="button"
                role="radio"
                aria-checked={borrador.serviciosCuentan === "todos"}
                disabled={estado.guardando}
                onClick={() => actualizar("serviciosCuentan", "todos")}
                className={claseSegmento(borrador.serviciosCuentan === "todos")}
              >
                Todos
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={borrador.serviciosCuentan === "seleccionados"}
                disabled={estado.guardando}
                onClick={() =>
                  actualizar("serviciosCuentan", "seleccionados")
                }
                className={claseSegmento(
                  borrador.serviciosCuentan === "seleccionados",
                )}
              >
                Seleccionados
              </button>
            </div>

            {borrador.serviciosCuentan === "seleccionados" ? (
              <div className="space-y-2">
                {servicios.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Aún no tienes servicios activos.
                  </p>
                ) : (
                  servicios.map((servicio) => {
                    const marcado = borrador.serviciosIds.includes(servicio.id);
                    return (
                      <button
                        key={servicio.id}
                        type="button"
                        role="checkbox"
                        aria-checked={marcado}
                        aria-label={servicio.nombre}
                        disabled={estado.guardando}
                        onClick={() => alternarServicio(servicio.id, !marcado)}
                        className={cn(
                          "flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
                          marcado
                            ? "border-brand bg-brand-muted"
                            : "border-border bg-secondary/50 hover:bg-accent",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                            marcado
                              ? "border-brand bg-brand text-white"
                              : "border-input bg-transparent",
                          )}
                        >
                          {marcado ? (
                            <Check className="size-4" aria-hidden="true" />
                          ) : null}
                        </span>
                        <span>{servicio.nombre}</span>
                      </button>
                    );
                  })
                )}
                <p className="text-xs text-muted-foreground">
                  Elige al menos un servicio: los demás no suman sellos.
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Cada cita completada de cualquier servicio suma un sello.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Apariencia</CardTitle>
            <CardDescription>
              Color e icono del sello en la tarjeta de tus clientes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>Color de la tarjeta</Label>
              <div className="flex flex-wrap items-center gap-2">
                {LEALTAD_COLORES_SUGERIDOS.map((sugerido) => {
                  const activo =
                    borrador.colorTarjeta.toLowerCase() === sugerido.hex;
                  return (
                    <button
                      key={sugerido.hex}
                      type="button"
                      aria-pressed={activo}
                      aria-label={`Color ${sugerido.nombre}`}
                      onClick={() =>
                        actualizar("colorTarjeta", sugerido.hex)
                      }
                      disabled={estado.guardando}
                      className={cn(
                        "flex size-11 items-center justify-center rounded-full border transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        activo
                          ? "border-white ring-2 ring-brand-bright ring-offset-2 ring-offset-card"
                          : "border-white/25",
                      )}
                      style={{ backgroundColor: sugerido.hex }}
                    >
                      <span className="sr-only">{sugerido.nombre}</span>
                    </button>
                  );
                })}
                <input
                  type="color"
                  value={colorValido ? borrador.colorTarjeta : "#2563eb"}
                  onChange={(event) =>
                    actualizar("colorTarjeta", event.target.value)
                  }
                  aria-label="Elegir color personalizado"
                  disabled={estado.guardando}
                  className="size-11 cursor-pointer rounded-md border border-input bg-transparent p-1"
                />
                <span className="font-mono text-sm text-muted-foreground">
                  {borrador.colorTarjeta || "#2563eb"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Elige un color de la paleta o uno personalizado.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Icono del sello</Label>
              <div
                className="grid grid-cols-3 gap-2 sm:grid-cols-6"
                role="group"
                aria-label="Icono del sello"
              >
                {LEALTAD_ICONOS.map((icono) => {
                  const activo = borrador.iconoSello === icono.id;
                  const Icono = iconoSelloDe(icono.id);
                  return (
                    <button
                      key={icono.id}
                      type="button"
                      aria-pressed={activo}
                      aria-label={icono.label}
                      disabled={estado.guardando}
                      onClick={() => actualizar("iconoSello", icono.id)}
                      className={cn(
                        "flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
                        activo
                          ? "border-brand bg-brand-muted text-brand-bright ring-1 ring-brand"
                          : "border-border bg-secondary/50 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icono className="size-5" aria-hidden="true" />
                      {icono.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {estado.error ? (
              <p className="text-sm text-destructive" role="alert">
                {estado.error}
              </p>
            ) : null}
          </CardContent>
        </Card>
        </form>
      </div>

      <ConfirmDialog
        open={confirmarApagar}
        onOpenChange={setConfirmarApagar}
        variante="aviso"
        titulo="¿Apagar la tarjeta de lealtad?"
        texto="Tus clientes dejarán de ver su tarjeta y no se sellarán nuevas citas. Tus datos se conservan: sellos, canjes y configuración seguirán guardados para cuando la reactives."
        textoConfirmar="Sí, apagar"
        textoCargando="Apagando..."
        onConfirm={() => {
          actualizar("activa", false);
          return true;
        }}
      />
    </>
  );
}
