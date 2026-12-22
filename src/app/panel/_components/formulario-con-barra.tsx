"use client";

import { ArrowLeft, Check, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { estadoBarraGuardado } from "@/lib/borrador";

import { useUnsavedChanges } from "@/app/_components/unsaved-changes";

export type ResultadoGuardarBorrador<T> =
  | { ok: true; valor: T }
  | {
      ok: false;
      campo?: string;
      codigo?: string;
      error: string;
      /**
       * Estado persistido parcial (por ejemplo, si el logo ya se guardó y
       * fallaron los campos). El borrador se conserva para reintentar.
       */
      guardado?: T;
      borrador?: T;
    };

export interface UseBorradorOptions<T> {
  valorInicial: T;
  /** Devuelve true cuando el borrador equivale al último estado guardado. */
  sonIguales: (borrador: T, guardado: T) => boolean;
  guardar: (borrador: T, guardado: T) => Promise<ResultadoGuardarBorrador<T>>;
  destinoRegreso: string;
  mensajeExito?: string;
}

export interface EstadoFormularioBorrador<T> {
  borrador: T;
  guardado: T;
  setBorrador: Dispatch<SetStateAction<T>>;
  hayCambios: boolean;
  guardando: boolean;
  error: string | null;
  campoError: string | null;
  codigoError: string | null;
  exito: boolean;
  mensajeExito: string;
  limpiarMensajes: () => void;
  guardarCambios: () => Promise<void>;
  regresar: () => void;
  descartar: () => void;
}

export function useBorrador<T>({
  valorInicial,
  sonIguales,
  guardar,
  destinoRegreso,
  mensajeExito = "Cambios guardados.",
}: UseBorradorOptions<T>): EstadoFormularioBorrador<T> {
  const router = useRouter();
  const { registrar, solicitarNavegacion } = useUnsavedChanges();
  const [borrador, setBorradorState] = useState<T>(valorInicial);
  const [guardado, setGuardado] = useState<T>(valorInicial);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campoError, setCampoError] = useState<string | null>(null);
  const [codigoError, setCodigoError] = useState<string | null>(null);
  const [exito, setExito] = useState(false);
  const guardandoRef = useRef(false);

  const hayCambios = !sonIguales(borrador, guardado);

  const limpiarMensajes = useCallback(() => {
    setError(null);
    setCampoError(null);
    setCodigoError(null);
    setExito(false);
  }, []);

  const setBorrador = useCallback<Dispatch<SetStateAction<T>>>((accion) => {
    setBorradorState(accion);
    setError(null);
    setCampoError(null);
    setCodigoError(null);
    setExito(false);
  }, []);

  const descartar = useCallback(() => {
    setBorradorState(guardado);
    setError(null);
    setCampoError(null);
    setCodigoError(null);
    setExito(false);
  }, [guardado]);

  useEffect(() => {
    if (!hayCambios) {
      registrar(null);
      return;
    }

    registrar({ descartar });
    return () => registrar(null);
  }, [hayCambios, descartar, registrar]);

  const guardarCambios = useCallback(async () => {
    if (guardandoRef.current || !hayCambios) {
      return;
    }

    guardandoRef.current = true;
    setGuardando(true);
    setError(null);
    setCampoError(null);
    setCodigoError(null);
    setExito(false);

    try {
      const resultado = await guardar(borrador, guardado);
      if (!resultado.ok) {
        if (resultado.guardado !== undefined) {
          setGuardado(resultado.guardado);
        }
        if (resultado.borrador !== undefined) {
          setBorradorState(resultado.borrador);
        }
        setError(resultado.error);
        setCampoError(resultado.campo ?? null);
        setCodigoError(resultado.codigo ?? null);
        toast.error(resultado.error);
        return;
      }

      setGuardado(resultado.valor);
      setBorradorState(resultado.valor);
      setExito(true);
      toast.success(mensajeExito);
    } catch {
      setError("No pudimos guardar los cambios. Inténtalo de nuevo.");
      toast.error("No pudimos guardar los cambios. Inténtalo de nuevo.");
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  }, [borrador, guardado, guardar, hayCambios, mensajeExito]);

  const regresar = useCallback(() => {
    solicitarNavegacion(() => {
      router.push(destinoRegreso);
    });
  }, [destinoRegreso, router, solicitarNavegacion]);

  return useMemo(
    () => ({
      borrador,
      guardado,
      setBorrador,
      hayCambios,
      guardando,
      error,
      campoError,
      codigoError,
      exito,
      mensajeExito,
      limpiarMensajes,
      guardarCambios,
      regresar,
      descartar,
    }),
    [
      borrador,
      guardado,
      setBorrador,
      hayCambios,
      guardando,
      error,
      campoError,
      codigoError,
      exito,
      mensajeExito,
      limpiarMensajes,
      guardarCambios,
      regresar,
      descartar,
    ]
  );
}

export interface BarraGuardadoProps {
  hayCambios: boolean;
  guardando: boolean;
  exito?: boolean;
  mensajeExito?: string;
  onRegresar: () => void;
  onGuardar: () => void;
  /**
   * "fija" (por defecto, pantallas completas) o "estatica" (diálogos,
   * donde la barra no debe flotar sobre la página).
   */
  variante?: "fija" | "estatica";
  etiquetaRegresar?: string;
}

export function BarraGuardado({
  hayCambios,
  guardando,
  exito = false,
  mensajeExito = "Cambios guardados.",
  onRegresar,
  onGuardar,
  variante = "fija",
  etiquetaRegresar = "Regresar",
}: BarraGuardadoProps) {
  const estado = estadoBarraGuardado({ hayCambios, guardando });

  return (
    <div
      data-estado={estado.estado}
      data-variante={variante}
      className={
        variante === "estatica"
          ? "border-t border-border pt-4"
          : "fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-card/95 px-4 py-3 backdrop-blur md:bottom-0 md:left-64 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      }
    >
      <div className="mx-auto w-full max-w-5xl">
        {exito ? (
          <p
            role="status"
            className="mb-2 flex items-center gap-1.5 text-xs font-medium text-status-confirmed"
          >
            <Check className="size-4" aria-hidden="true" />
            {mensajeExito}
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onRegresar}
            className="min-h-11"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {etiquetaRegresar}
          </Button>

          {estado.mostrarGuardar ? (
            <Button
              type="button"
              onClick={onGuardar}
              disabled={estado.deshabilitarGuardar}
              className="barra-accion min-h-11"
            >
              {guardando ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              {estado.etiquetaGuardar}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export interface FormularioConBarraProps<T> {
  valorInicial: T;
  sonIguales: (borrador: T, guardado: T) => boolean;
  guardar: (borrador: T, guardado: T) => Promise<ResultadoGuardarBorrador<T>>;
  destinoRegreso: string;
  mensajeExito?: string;
  children: (estado: EstadoFormularioBorrador<T>) => ReactNode;
}

/**
 * Formulario genérico con borrador y barra fija de guardado. Sirve para
 * cualquier pantalla que compare un borrador contra el último estado guardado
 * y necesite confirmar la salida con cambios pendientes.
 */
export function FormularioConBarra<T>({
  valorInicial,
  sonIguales,
  guardar,
  destinoRegreso,
  mensajeExito,
  children,
}: FormularioConBarraProps<T>) {
  const estado = useBorrador({
    valorInicial,
    sonIguales,
    guardar,
    destinoRegreso,
    mensajeExito,
  });

  return (
    <div className="space-y-6 pb-24 md:pb-16">
      {children(estado)}
      <BarraGuardado
        hayCambios={estado.hayCambios}
        guardando={estado.guardando}
        exito={estado.exito}
        mensajeExito={estado.mensajeExito}
        onRegresar={estado.regresar}
        onGuardar={() => {
          void estado.guardarCambios();
        }}
      />
    </div>
  );
}
