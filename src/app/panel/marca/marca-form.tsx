"use client";

import { AlertTriangle, Check, ImagePlus, Trash2 } from "lucide-react";
import Image from "next/image";
import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";

import { Button } from "@/components/ui/button";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_LOGO_BYTES } from "@/lib/image-upload";
import { iniciales } from "@/lib/iniciales";
import {
  COLOR_FONDO_OSCURO,
  CONTRASTE_MINIMO,
  PALETA_SUGERIDA,
  contraste,
  esHexValido,
} from "@/lib/marca";
import { cn } from "@/lib/utils";

import {
  actualizarMarcaAction,
  quitarLogoAction,
  subirLogoAction,
  type MarcaFormState,
} from "./actions";

export interface MarcaBarberia {
  nombre: string;
  slug: string;
  logoPath: string | null;
  logoUrl: string | null;
  colorAcento: string | null;
  descripcion: string | null;
  instagram: string | null;
}

interface MarcaFormProps {
  barberia: MarcaBarberia;
}

const initialState: MarcaFormState = {};

export function MarcaForm({ barberia }: MarcaFormProps) {
  const [state, formAction, pending] = useActionState(
    actualizarMarcaAction,
    initialState
  );
  const [color, setColor] = useState(barberia.colorAcento ?? "");
  const [descripcion, setDescripcion] = useState(barberia.descripcion ?? "");
  const [instagram, setInstagram] = useState(barberia.instagram ?? "");

  const [logoActual, setLogoActual] = useState<string | null>(barberia.logoUrl);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoOk, setLogoOk] = useState(false);
  const [logoPending, startLogoTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!previewUrl) {
      return;
    }
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const colorEvaluado = color || "#2563eb";
  const ratio = useMemo(() => {
    if (!esHexValido(colorEvaluado)) {
      return null;
    }
    return contraste(colorEvaluado, COLOR_FONDO_OSCURO);
  }, [colorEvaluado]);
  const contrasteBajo = ratio !== null && ratio < CONTRASTE_MINIMO;
  const colorInvalido = color !== "" && !esHexValido(color);

  function handleLogoFileChange() {
    setLogoError(null);
    setLogoOk(false);
    const file = fileInputRef.current?.files?.[0] ?? null;

    if (!file) {
      setPreviewUrl(null);
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setPreviewUrl(null);
      setLogoError("El logo no puede pesar más de 2 MB.");
      return;
    }

    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleLogoSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLogoError(null);
    setLogoOk(false);

    const file = fileInputRef.current?.files?.[0] ?? null;
    if (!file) {
      setLogoError("Selecciona una imagen para tu logo.");
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setLogoError("El logo no puede pesar más de 2 MB.");
      return;
    }

    const formData = new FormData();
    formData.set("logo", file);

    startLogoTransition(async () => {
      const result = await subirLogoAction(formData);
      if (!result.ok) {
        setLogoError(result.error ?? "No pudimos subir el logo.");
        return;
      }

      setLogoActual(result.logoUrl ?? null);
      setPreviewUrl(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setLogoOk(true);
    });
  }

  function handleRemoveLogo() {
    setLogoError(null);
    setLogoOk(false);

    startLogoTransition(async () => {
      const result = await quitarLogoAction();
      if (!result.ok) {
        setLogoError(result.error ?? "No pudimos quitar el logo.");
        return;
      }

      setLogoActual(null);
      setPreviewUrl(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    });
  }

  const logoMostrado = previewUrl ?? logoActual;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl border border-border bg-card">
        <CardHeader>
          <CardTitle>Logo</CardTitle>
          <CardDescription>
            PNG, JPG o WebP, máximo 2 MB. Se recomienda una imagen cuadrada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            {logoMostrado ? (
              <Image
                src={logoMostrado}
                alt={`Logo de ${barberia.nombre}`}
                width={96}
                height={96}
                unoptimized
                className="size-24 shrink-0 rounded-full border border-brand/60 bg-brand-muted object-cover"
              />
            ) : (
              <div
                role="img"
                aria-label={`Logo de ${barberia.nombre}`}
                className="flex size-24 shrink-0 items-center justify-center rounded-full border border-brand/60 bg-brand-muted"
              >
                <span className="text-2xl font-semibold text-brand-bright">
                  {iniciales(barberia.nombre)}
                </span>
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2">
              <form onSubmit={handleLogoSubmit} className="flex flex-col gap-2">
                <Label htmlFor="marca-logo">Archivo del logo</Label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    ref={fileInputRef}
                    id="marca-logo"
                    name="logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoFileChange}
                    disabled={logoPending}
                    className="h-auto py-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1 file:text-sm file:font-medium file:text-secondary-foreground"
                  />
                  <Button type="submit" disabled={logoPending} className="shrink-0">
                    <ImagePlus className="size-4" aria-hidden="true" />
                    {logoPending ? "Subiendo..." : "Subir logo"}
                  </Button>
                </div>
              </form>

              {logoActual || previewUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={logoPending}
                  onClick={handleRemoveLogo}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Quitar logo
                </Button>
              ) : null}
            </div>
          </div>

          {logoError ? (
            <p className="text-sm text-destructive" role="alert">
              {logoError}
            </p>
          ) : null}
          {logoOk ? (
            <p className="flex items-center gap-1.5 text-sm text-status-confirmed">
              <Check className="size-4" aria-hidden="true" />
              Logo actualizado.
            </p>
          ) : null}
        </CardContent>
      </section>

      <form action={formAction} className="space-y-6">
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="marca-color-personalizado">Color de acento</Label>
            <p className="text-sm text-muted-foreground">
              Se usa en tu página pública. Elige de la paleta o personalízalo.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PALETA_SUGERIDA.map((sugerido) => {
              const activo = color.toLowerCase() === sugerido.hex;
              return (
                <button
                  key={sugerido.hex}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setColor(sugerido.hex)}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-md border px-3 text-left text-sm transition-colors active:scale-95",
                    activo
                      ? "border-brand bg-brand-muted font-semibold text-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="size-4 shrink-0 rounded-full border border-white/20"
                    style={{ backgroundColor: sugerido.hex }}
                  />
                  <span className="truncate">{sugerido.nombre}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <input
                id="marca-color-personalizado"
                type="color"
                value={esHexValido(colorEvaluado) ? colorEvaluado : "#2563eb"}
                onChange={(event) => setColor(event.target.value)}
                aria-label="Elegir color personalizado"
                className="size-9 cursor-pointer rounded-md border border-input bg-transparent p-1"
              />
              <span className="font-mono text-sm text-muted-foreground">
                {color || "#2563eb (predeterminado)"}
              </span>
            </div>
            {color ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setColor("")}
              >
                Usar azul predeterminado
              </Button>
            ) : null}
          </div>
          <input type="hidden" name="colorAcento" value={color} />

          {colorInvalido || contrasteBajo ? (
            <p
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {colorInvalido
                ? "Usa un color hexadecimal válido, por ejemplo #2563eb."
                : `Contraste insuficiente (${ratio?.toFixed(2)}:1 sobre el fondo oscuro). Elige un color más claro; el mínimo es ${CONTRASTE_MINIMO}:1.`}
            </p>
          ) : ratio !== null ? (
            <p className="text-sm text-muted-foreground">
              Contraste con el fondo oscuro: {ratio.toFixed(2)}:1.
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="marca-descripcion">Descripción</Label>
            <span className="text-xs tabular-nums text-muted-foreground">
              {descripcion.length}/280
            </span>
          </div>
          <Textarea
            id="marca-descripcion"
            name="descripcion"
            value={descripcion}
            onChange={(event) => setDescripcion(event.target.value)}
            maxLength={280}
            rows={4}
            placeholder="Cuenta a tus clientes qué hace especial a tu barbería."
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="marca-instagram">Instagram</Label>
          <Input
            id="marca-instagram"
            name="instagram"
            value={instagram}
            onChange={(event) => setInstagram(event.target.value)}
            maxLength={200}
            placeholder="@tublería o https://instagram.com/tu-barberia"
          />
          <p className="text-sm text-muted-foreground">
            Opcional. Se muestra como enlace en tu página pública.
          </p>
        </div>

        {state.error ? (
          <p className="text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p className="text-sm text-muted-foreground">Marca guardada.</p>
        ) : null}

        <Button type="submit" disabled={pending}>
          {pending ? "Guardando..." : "Guardar marca"}
        </Button>
      </form>
    </div>
  );
}
