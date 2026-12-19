import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { esAdulto, type MovimientoPersonal } from "@kasa/compartido/dominio";
import { leerMovimientosDelMes, obtenerMovimiento } from "@kasa/compartido/datos";
import { supabase } from "../../datos/supabase";
import { useSesion } from "../../datos/sesion";
import { useFamilia } from "../../datos/familia";

/**
 * Mi id, o null si no hay nada que mostrar. A un Menor lo regresa a Finanzas (SPEC 13). Quien
 * lo use pone este id como `key` de su contenido: al cambiar de cuenta se descarta lo leído y lo escrito.
 */
export function useMiId(): string | null {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const esMenor = !!familia && !esAdulto(familia.rol);
  useEffect(() => {
    if (esMenor) router.replace("/finanzas" as Href);
  }, [esMenor]);
  return sesion && familia && !esMenor ? sesion.user.id : null;
}

/** Corre `recargar` al entrar a la pantalla y al volver la app a primer plano. Lo personal no va en vivo. */
function useAlDia(recargar: () => Promise<unknown>) {
  useFocusEffect(useCallback(() => {
    void recargar();
  }, [recargar]));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void recargar();
    });
    return () => sub.remove();
  }, [recargar]);
}

/**
 * Mis movimientos de un mes. null mientras carga otro mes; al refrescar el mismo, lo que ya
 * se veía se queda. `recargar` dice si se pudo. Igual que en web.
 */
export function useMovimientosDelMes(usuarioId: string, mes: string) {
  const [leido, setLeido] = useState<{ mes: string; movimientos: MovimientoPersonal[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);

  const recargar = useCallback(async (): Promise<boolean> => {
    // Al cambiar rápido de mes, solo cuenta la última lectura.
    const mio = ++turno.current;
    try {
      const movimientos = await leerMovimientosDelMes(supabase, usuarioId, mes);
      if (mio !== turno.current) return false;
      setLeido({ mes, movimientos });
      setError(null);
      return true;
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
      return false;
    }
  }, [usuarioId, mes]);

  useAlDia(recargar);
  return { movimientos: leido?.mes === mes ? leido.movimientos : null, error, recargar };
}

/** Un movimiento. `undefined` mientras carga; null si no existe o no es mío. */
export function useMovimiento(id: string) {
  const [movimiento, setMovimiento] = useState<MovimientoPersonal | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    try {
      setMovimiento(await obtenerMovimiento(supabase, id));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useAlDia(recargar);
  return { movimiento, error, recargar };
}

// Aviso temporal ("Movimiento guardado") que la lista muestra al volver de guardar o borrar.
let avisoPendiente: string | null = null;
export const dejarAviso = (texto: string) => {
  avisoPendiente = texto;
};
export const tomarAviso = () => {
  const a = avisoPendiente;
  avisoPendiente = null;
  return a;
};

/** Regresa a Mis finanzas dentro de su pila. */
export const irAPersonales = () => router.dismissTo("/finanzas/personal" as Href);
