"use client";

import { AlertTriangle, ImagePlus, Trash2, Undo2 } from "lucide-react";
import Image from "next/image";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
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
import {
  borradorMarcaInicial,
  guardarMarcaBorrador,
  sonIgualesMarca,
  type AccionesGuardadoMarca,
  type BorradorMarca,
} from "@/lib/marca-borrador";
import { cn } from "@/lib/utils";

import {
  FormularioConBarra,
  type EstadoFormularioBorrador,
  type ResultadoGuardarBorrador,
} from "../_components/formulario-con-barra";
import {
  actualizarMarcaAction,
  quitarLogoAction,
  subirLogoAction,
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

const accionesMarca: AccionesGuardadoMarca = {
  subirLogo: async (archivo) => {
    const formData = new FormData();
    formData.set("logo", archivo);
    const resultado = await subirLogoAction(formData);

    if (!resultado.ok) {
      return {
        ok: false,
        error: resultado.error ?? "No pudimos subir el logo.",
      };
    }

    return { ok: true, valor: { logoUrl: resultado.logoUrl ?? null } };
  },
  quitarLogo: async () => {
    const resultado = await quitarLogoAction();

    if (!resultado.ok) {
      return {
        ok: false,
        error: resultado.error ?? "No pudimos quitar el logo.",
      };
    }

    return { ok: true, valor: { logoUrl: null } };
  },
  guardarCampos: async (campos) => {
    const formData = new FormData();
    formData.set("colorAcento", campos.colorAcento);
    formData.set("descripcion", campos.descripcion);
    formData.set("instagram", campos.instagram);
    const resultado = await actualizarMarcaAction({}, formData);

    if (!resultado.ok) {
      return {
        ok: false,
        error: resultado.error ?? "No pudimos guardar los cambios.",
      };
    }

    return { ok: true };
  },
};

async function guardarMarca(
  borrador: BorradorMarca,
  guardado: BorradorMarca
): Promise<ResultadoGuardarBorrador<BorradorMarca>> {
  const resultado = await guardarMarcaBorrador({
    borrador,
    guardado,
    acciones: accionesMarca,
  });

  if (!resultado.ok) {
    if (resultado.logoAplicado) {
      const guardadoParcial: BorradorMarca = {
        ...guardado,
        logoUrl: resultado.logoUrl,
      };
      const borradorParcial: BorradorMarca = {
        ...borrador,
        logoUrl: resultado.logoUrl,
        logoArchivo: null,
        quitarLogo: false,
      };

      return {
        ok: false,
        campo: resultado.campo,
        codigo: resultado.codigo,
        error: resultado.error,
        guardado: guardadoParcial,
        borrador: borradorParcial,
      };
    }

    return {
      ok: false,
      campo: resultado.campo,
      codigo: resultado.codigo,
      error: resultado.error,
    };
  }

  const estadoGuardado: BorradorMarca = {
    ...borrador,
    logoUrl: resultado.logoUrl,
    logoArchivo: null,
    quitarLogo: false,
  };

  return { ok: true, valor: estadoGuardado };
}

export function MarcaForm({ barberia }: MarcaFormProps) {
  const valorInicial = useMemo(
    () =>
      borradorMarcaInicial({
        logoUrl: barberia.logoUrl,
        colorAcento: barberia.colorAcento,
        descripcion: barberia.descripcion,
        instagram: barberia.instagram,
      }),
    [
      barberia.logoUrl,
      barberia.colorAcento,
      barberia.descripcion,
      barberia.instagram,
    ]
  );

  return (
    <FormularioConBarra
      valorInicial={valorInicial}
      sonIguales={sonIgualesMarca}
      guardar={guardarMarca}
      destinoRegreso="/panel"
      mensajeExito="Marca guardada."
    >
      {(estado) => <MarcaCampos barberia={barberia} estado={estado} />}
    </FormularioConBarra>
  );
}

interface MarcaCamposProps {
  barberia: MarcaBarberia;
  estado: EstadoFormularioBorrador<BorradorMarca>;
}

function MarcaCampos({ barberia, estado }: MarcaCamposProps) {
  const { borrador, setBorrador } = estado;
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [logoErrorLocal, setLogoErrorLocal] = useState<string | null>(null);
  const [confirmarQuitarLogo, setConfirmarQuitarLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const color = borrador.colorAcento;
  const colorEvaluado = color || "#2563eb";
  const ratio = useMemo(() => {
    if (!esHexValido(colorEvaluado)) {
      return null;
    }
    return contraste(colorEvaluado, COLOR_FONDO_OSCURO);
  }, [colorEvaluado]);
  const contrasteBajo = ratio !== null && ratio < CONTRASTE_MINIMO;
  const colorInvalido = color !== "" && !esHexValido(color);

  const colorServerError =
    estado.codigoError === "COLOR_INVALIDO" ||
    estado.codigoError === "CONTRASTE_BAJO"
      ? estado.error
      : null;
  const descripcionServerError =
    estado.codigoError === "DATOS_INVALIDOS" ? estado.error : null;
  const instagramServerError =
    estado.codigoError === "INSTAGRAM_INVALIDO" ? estado.error : null;
  const logoServerError =
    estado.campoError === "logo" ? estado.error : null;
  const errorGeneral =
    estado.error &&
    !colorServerError &&
    !descripcionServerError &&
    !instagramServerError &&
    !logoServerError
      ? estado.error
      : null;

  const mensajeColor = colorInvalido
    ? "Usa un color hexadecimal válido, por ejemplo #2563eb."
    : contrasteBajo
      ? `Contraste insuficiente (${ratio?.toFixed(2)}:1 sobre el fondo oscuro). Elige un color más claro; el mínimo es ${CONTRASTE_MINIMO}:1.`
      : colorServerError;

  const logoMostrado =
    borrador.logoArchivo && previewUrl
      ? previewUrl
      : borrador.quitarLogo
        ? null
        : borrador.logoUrl;
  const logoError = logoErrorLocal ?? logoServerError;

  function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    // Permite volver a elegir el mismo archivo después de guardar o quitar.
    event.target.value = "";
    setLogoErrorLocal(null);

    if (!file) {
      setPreviewUrl(null);
      setBorrador((previo) => ({ ...previo, logoArchivo: null }));
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setPreviewUrl(null);
      setLogoErrorLocal("El logo no puede pesar más de 2 MB.");
      setBorrador((previo) => ({ ...previo, logoArchivo: null }));
      return;
    }

    setPreviewUrl(URL.createObjectURL(file));
    setBorrador((previo) => ({
      ...previo,
      logoArchivo: file,
      quitarLogo: false,
    }));
  }

  function handleQuitarLogo() {
    setLogoErrorLocal(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setBorrador((previo) => ({
      ...previo,
      logoArchivo: null,
      quitarLogo: previo.logoUrl !== null,
    }));
  }

  function handleConservarLogo() {
    setLogoErrorLocal(null);
    setBorrador((previo) => ({ ...previo, quitarLogo: false }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void estado.guardarCambios();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Logo</CardTitle>
          <CardDescription>
            PNG, JPG o WebP, máximo 2 MB. Se recomienda una imagen cuadrada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {logoMostrado ? (
              <Image
                src={logoMostrado}
                alt={`Logo de ${barberia.nombre}`}
                width={128}
                height={128}
                unoptimized
                className="size-28 shrink-0 rounded-full border border-brand/60 bg-brand-muted object-cover sm:size-32"
              />
            ) : (
              <div
                role="img"
                aria-label={`Logo de ${barberia.nombre}`}
                className="flex size-28 shrink-0 items-center justify-center rounded-full border border-brand/60 bg-brand-muted sm:size-32"
              >
                <span className="text-3xl font-semibold text-brand-bright">
                  {iniciales(barberia.nombre)}
                </span>
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="marca-logo">Archivo del logo</Label>
                <Input
                  ref={fileInputRef}
                  id="marca-logo"
                  name="logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoChange}
                  disabled={estado.guardando}
                  className="h-auto min-h-11 py-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1 file:text-sm file:font-medium file:text-secondary-foreground"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {logoMostrado ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={estado.guardando}
                    onClick={() => setConfirmarQuitarLogo(true)}
                    className="min-h-11"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Quitar logo
                  </Button>
                ) : null}
                {borrador.quitarLogo && borrador.logoUrl ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={estado.guardando}
                    onClick={handleConservarLogo}
                    className="min-h-11"
                  >
                    <Undo2 className="size-4" aria-hidden="true" />
                    Conservar logo
                  </Button>
                ) : null}
              </div>

              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ImagePlus className="size-3.5" aria-hidden="true" />
                El logo se actualiza al guardar los cambios.
              </p>
            </div>
          </div>

          {logoError ? (
            <p className="text-sm text-destructive" role="alert">
              {logoError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Color de acento</CardTitle>
          <CardDescription>
            Se usa en tu página pública. Elige de la paleta o personalízalo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PALETA_SUGERIDA.map((sugerido) => {
              const activo = color.toLowerCase() === sugerido.hex;
              return (
                <button
                  key={sugerido.hex}
                  type="button"
                  aria-pressed={activo}
                  onClick={() =>
                    setBorrador((previo) => ({
                      ...previo,
                      colorAcento: sugerido.hex,
                    }))
                  }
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
                onChange={(event) =>
                  setBorrador((previo) => ({
                    ...previo,
                    colorAcento: event.target.value,
                  }))
                }
                aria-label="Elegir color personalizado"
                className="size-11 cursor-pointer rounded-md border border-input bg-transparent p-1"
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
                onClick={() =>
                  setBorrador((previo) => ({ ...previo, colorAcento: "" }))
                }
                className="min-h-11"
              >
                Usar azul predeterminado
              </Button>
            ) : null}
          </div>

          {mensajeColor ? (
            <p
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              {mensajeColor}
            </p>
          ) : ratio !== null ? (
            <p className="text-sm text-muted-foreground">
              Contraste con el fondo oscuro: {ratio.toFixed(2)}:1.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <CardTitle className="text-base">Descripción</CardTitle>
              <CardDescription>
                Cuenta a tus clientes qué hace especial a tu barbería.
              </CardDescription>
            </div>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {borrador.descripcion.length}/280
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Label htmlFor="marca-descripcion" className="sr-only">
            Descripción
          </Label>
          <Textarea
            id="marca-descripcion"
            name="descripcion"
            value={borrador.descripcion}
            onChange={(event) =>
              setBorrador((previo) => ({
                ...previo,
                descripcion: event.target.value,
              }))
            }
            maxLength={280}
            rows={5}
            placeholder="Cuenta a tus clientes qué hace especial a tu barbería."
            className="min-h-32"
          />
          {descripcionServerError ? (
            <p className="text-sm text-destructive" role="alert">
              {descripcionServerError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Redes</CardTitle>
          <CardDescription>
            Opcional. Se muestra como enlace en tu página pública.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="marca-instagram">Instagram</Label>
            <Input
              id="marca-instagram"
              name="instagram"
              value={borrador.instagram}
              onChange={(event) =>
                setBorrador((previo) => ({
                  ...previo,
                  instagram: event.target.value,
                }))
              }
              maxLength={200}
              placeholder="@tubarberia o https://instagram.com/tu-barberia"
              className="min-h-11"
            />
          </div>
          <p className="text-sm text-muted-foreground">
            Escribe un usuario de Instagram o un enlace https://instagram.com/…
          </p>
          {instagramServerError ? (
            <p className="text-sm text-destructive" role="alert">
              {instagramServerError}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {errorGeneral ? (
        <p
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {errorGeneral}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirmarQuitarLogo}
        onOpenChange={setConfirmarQuitarLogo}
        variante="peligro"
        titulo="¿Quitar el logo?"
        texto="El logo actual dejará de mostrarse en tu página pública cuando guardes los cambios. Si cancelas, se conserva tu logo actual."
        textoConfirmar="Sí, quitar logo"
        onConfirm={() => {
          handleQuitarLogo();
          return true;
        }}
      />
    </form>
  );
}
