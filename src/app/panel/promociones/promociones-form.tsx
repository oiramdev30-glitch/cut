"use client";

import { Gift, Loader2, Power } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";

import { TarjetaLealtad } from "@/app/_components/tarjeta-lealtad";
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
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="size-5 text-brand-bright" aria-hidden="true" />
              Tarjeta de lealtad
            </CardTitle>
            <CardDescription>
              Tus clientes juntan sellos en cada corte completado y canjean
              un premio al completar la meta. La tarjeta aparece en la
              confirmación de su reserva y en su enlace privado.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              onClick={activar}
              disabled={activando}
              className="min-h-11 w-full sm:w-auto"
              aria-busy={activando}
            >
              {activando ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Power className="size-4" aria-hidden="true" />
              )}
              {activando ? "Activando..." : "Activar tarjeta"}
            </Button>
          </CardContent>
        </Card>

        <TarjetaLealtad
          barberiaNombre={barberiaNombre}
          logoUrl={logoUrl}
          metaCortes={config?.metaCortes ?? 10}
          sellosSinCanjear={Math.min(3, config?.metaCortes ?? 10)}
          premioTexto={textoPremioLealtad(premioEjemplo)}
          colorTarjeta={config?.colorTarjeta ?? "#2563eb"}
          iconoSello={config?.iconoSello ?? "tijeras"}
        />
      </div>
    );
  }

  return (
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
  const [mostrarVistaPrevia, setMostrarVistaPrevia] = useState(true);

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

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-3">
              <span>Tarjeta de lealtad</span>
              <button
                type="button"
                role="switch"
                aria-checked={borrador.activa}
                aria-label="Activar tarjeta de lealtad"
                disabled={estado.guardando}
                onClick={() => actualizar("activa", !borrador.activa)}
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
              Activa o apaga la tarjeta. Al apagarla se conservan sellos,
              canjes y configuración: nada se muestra a tus clientes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="lealtad-meta">Meta de cortes</Label>
                <Select
                  value={borrador.metaOpcion}
                  onValueChange={(valor) => actualizar("metaOpcion", valor)}
                  disabled={estado.guardando}
                >
                  <SelectTrigger id="lealtad-meta">
                    <SelectValue placeholder="Elige la meta" />
                  </SelectTrigger>
                  <SelectContent>
                    {LEALTAD_META_OPCIONES.map((meta) => (
                      <SelectItem key={meta} value={String(meta)}>
                        {meta} cortes
                      </SelectItem>
                    ))}
                    <SelectItem value={META_OTRO}>Otro</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {borrador.metaOpcion === META_OTRO ? (
                <div className="space-y-2">
                  <Label htmlFor="lealtad-meta-otro">
                    Tu meta (2 a 50)
                  </Label>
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
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="lealtad-premio-tipo">Premio</Label>
              <Select
                value={borrador.premioTipo}
                onValueChange={(valor) => actualizar("premioTipo", valor)}
                disabled={estado.guardando}
              >
                <SelectTrigger id="lealtad-premio-tipo">
                  <SelectValue placeholder="Elige el premio" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="servicio_gratis">
                    Servicio gratis
                  </SelectItem>
                  <SelectItem value="descuento_porcentaje">
                    Descuento por porcentaje
                  </SelectItem>
                </SelectContent>
              </Select>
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
            <div className="space-y-2">
              <Label htmlFor="lealtad-cuentan">Contar</Label>
              <Select
                value={borrador.serviciosCuentan}
                onValueChange={(valor) =>
                  actualizar("serviciosCuentan", valor)
                }
                disabled={estado.guardando}
              >
                <SelectTrigger id="lealtad-cuentan">
                  <SelectValue placeholder="Elige qué cuenta" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los servicios</SelectItem>
                  <SelectItem value="seleccionados">
                    Solo los seleccionados
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {borrador.serviciosCuentan === "seleccionados" ? (
              <fieldset className="space-y-1">
                <legend className="sr-only">Servicios seleccionados</legend>
                {servicios.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Aún no tienes servicios activos.
                  </p>
                ) : (
                  servicios.map((servicio) => (
                    <label
                      key={servicio.id}
                      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm transition-colors hover:bg-accent"
                    >
                      <input
                        type="checkbox"
                        checked={borrador.serviciosIds.includes(servicio.id)}
                        onChange={(event) =>
                          alternarServicio(servicio.id, event.target.checked)
                        }
                        disabled={estado.guardando}
                        className="size-5 shrink-0 rounded border-input"
                      />
                      <span>{servicio.nombre}</span>
                    </label>
                  ))
                )}
              </fieldset>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Color e icono</CardTitle>
            <CardDescription>
              Así se ve el sello en la tarjeta de tus clientes.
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
                          ? "border-white ring-2 ring-brand-bright"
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="lealtad-icono">Icono del sello</Label>
              <Select
                value={borrador.iconoSello}
                onValueChange={(valor) => actualizar("iconoSello", valor)}
                disabled={estado.guardando}
              >
                <SelectTrigger id="lealtad-icono">
                  <SelectValue placeholder="Elige el icono" />
                </SelectTrigger>
                <SelectContent>
                  {LEALTAD_ICONOS.map((icono) => (
                    <SelectItem key={icono.id} value={icono.id}>
                      {icono.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {estado.error ? (
              <p className="text-sm text-destructive" role="alert">
                {estado.error}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </form>

      <aside className="space-y-3 lg:sticky lg:top-24">
        <button
          type="button"
          aria-expanded={mostrarVistaPrevia}
          onClick={() => setMostrarVistaPrevia((valor) => !valor)}
          className="min-h-11 text-sm font-medium text-brand-bright focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
        >
          {mostrarVistaPrevia ? "Ocultar vista previa" : "Ver vista previa"}
        </button>
        <div className={cn(!mostrarVistaPrevia && "hidden lg:block")}>
          <p className="mb-2 text-sm font-medium">Vista previa</p>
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
          <p className="mt-2 text-xs text-muted-foreground">
            Ejemplo con 3 sellos. Tus clientes ven su progreso real.
          </p>
        </div>
      </aside>
    </div>
  );
}
