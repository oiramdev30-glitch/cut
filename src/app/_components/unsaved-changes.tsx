"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { ConfirmDialog } from "@/app/_components/confirm-dialog";
import {
  estadoConfirmacionSalida,
  resultadoDecisionSalida,
  type DecisionSalida,
} from "@/lib/borrador";

const CLAVE_CENTINELA = "__cutSalidaPendiente";

export interface RegistroCambiosSinGuardar {
  /** Restaura el borrador al último estado guardado al descartar. */
  descartar: () => void;
}

export interface UnsavedChangesValue {
  hayCambios: boolean;
  registrar: (registro: RegistroCambiosSinGuardar | null) => void;
  solicitarNavegacion: (navegar: () => void) => void;
}

const sinBloqueo: UnsavedChangesValue = {
  hayCambios: false,
  registrar: () => {},
  solicitarNavegacion: (navegar) => navegar(),
};

const UnsavedChangesContext =
  createContext<UnsavedChangesValue>(sinBloqueo);

function estadoHistorialActual(): Record<string, unknown> {
  const actual: unknown = window.history.state;
  if (typeof actual === "object" && actual !== null) {
    return { ...(actual as Record<string, unknown>) };
  }
  return {};
}

/**
 * Bloquea la salida de pantallas con cambios sin guardar. Los enlaces del
 * panel consultan el contexto, y el proveedor intercepta el botón/gesto de
 * regresar del navegador y el cierre o recarga de pestaña.
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [hayCambios, setHayCambios] = useState(false);
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const registroRef = useRef<RegistroCambiosSinGuardar | null>(null);
  const accionPendienteRef = useRef<(() => void) | null>(null);
  const sentinelActivoRef = useRef(false);
  const sentinelHrefRef = useRef<string | null>(null);
  const permitirSalidaRef = useRef(false);

  const registrar = useCallback(
    (registro: RegistroCambiosSinGuardar | null) => {
      registroRef.current = registro;
      setHayCambios(registro !== null);
    },
    []
  );

  const empujarCentinela = useCallback(() => {
    if (typeof window === "undefined" || sentinelActivoRef.current) {
      return;
    }

    const hrefActual = window.location.href;
    const actual = estadoHistorialActual();
    sentinelActivoRef.current = true;

    // Si ya estamos sobre un centinela de esta misma URL (por ejemplo, tras
    // guardar y volver a editar), se reutiliza en lugar de acumular entradas.
    if (
      actual[CLAVE_CENTINELA] === true &&
      sentinelHrefRef.current === hrefActual
    ) {
      return;
    }

    window.history.pushState(
      { ...actual, [CLAVE_CENTINELA]: true },
      "",
      hrefActual
    );
    sentinelHrefRef.current = hrefActual;
  }, []);

  useEffect(() => {
    if (!hayCambios) {
      return;
    }

    empujarCentinela();

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!registroRef.current) {
        return;
      }
      event.preventDefault();
      // Chrome y navegadores antiguos requieren returnValue.
      event.returnValue = "";
    }

    function handlePopState() {
      if (!sentinelActivoRef.current) {
        return;
      }

      // El navegador ya retrocedió a la entrada anterior (misma URL). Si se
      // confirma descartar, history.back() sale de verdad de la pantalla.
      sentinelActivoRef.current = false;
      if (permitirSalidaRef.current) {
        return;
      }

      accionPendienteRef.current = () => {
        permitirSalidaRef.current = true;
        window.history.back();
      };
      setDialogoAbierto(true);
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
      sentinelActivoRef.current = false;
    };
  }, [hayCambios, empujarCentinela]);

  const solicitarNavegacion = useCallback((navegar: () => void) => {
    if (!registroRef.current) {
      navegar();
      return;
    }

    accionPendienteRef.current = navegar;
    setDialogoAbierto(true);
  }, []);

  const decidir = useCallback((decision: DecisionSalida) => {
    const resultado = resultadoDecisionSalida(decision);
    const accion = accionPendienteRef.current;
    accionPendienteRef.current = null;
    setDialogoAbierto(false);

    if (!resultado.navegar) {
      if (registroRef.current) {
        // Si el diálogo vino de un enlace, el centinela sigue activo. Si vino
        // de "atrás", el navegador ya salió de él y hay que empujarlo de nuevo.
        empujarCentinela();
      }
      return;
    }

    permitirSalidaRef.current = true;
    registroRef.current?.descartar();
    accion?.();
    window.setTimeout(() => {
      permitirSalidaRef.current = false;
    }, 0);
  }, [empujarCentinela]);

  const value = useMemo(
    () => ({ hayCambios, registrar, solicitarNavegacion }),
    [hayCambios, registrar, solicitarNavegacion]
  );

  const confirmacion = estadoConfirmacionSalida(dialogoAbierto);

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={confirmacion.visible}
        onOpenChange={(abierto) => {
          if (!abierto) {
            decidir("seguir_editando");
          }
        }}
        variante="aviso"
        titulo="Cambios sin guardar"
        texto={confirmacion.mensaje}
        textoConfirmar={confirmacion.botonDescartar}
        textoCancelar={confirmacion.botonSeguir}
        cerrarAlConfirmar={false}
        onConfirm={() => {
          // `decidir` ya cierra el diálogo cambiando `open`; se devuelve
          // false para que ConfirmDialog no intente cerrarlo otra vez
          // (eso se interpretaría como "seguir editando").
          decidir("descartar_cambios");
          return false;
        }}
      />
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges(): UnsavedChangesValue {
  return useContext(UnsavedChangesContext);
}
