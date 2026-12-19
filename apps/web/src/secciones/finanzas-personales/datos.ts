"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { esAdulto, type MovimientoPersonal } from "@kasa/compartido/dominio";
import { leerMovimientosDelMes, obtenerMovimiento } from "@kasa/compartido/datos";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { useAlDia } from "../finanzas/datos";

/**
 * Mi id, o null si no hay nada que mostrar. A un Menor lo regresa a Finanzas (SPEC 13). Quien
 * lo use pone este id como `key` de su contenido: al cambiar de cuenta se descarta todo lo
 * leído y lo escrito, aunque la página siga oculta en el DOM (cacheComponents).
 */
export function useMiId(): string | null {
  const { sesion, familia } = useCuenta();
  const router = useRouter();
  const esMenor = !!familia && !esAdulto(familia.rol);
  useEffect(() => {
    if (esMenor) router.replace("/finanzas");
  }, [esMenor, router]);
  return sesion && familia && !esMenor ? sesion.user.id : null;
}

/**
 * Mis movimientos de un mes. null mientras carga otro mes; al refrescar el mismo, lo que ya
 * se veía se queda. `recargar` dice si se pudo.
 */
export function useMovimientosDelMes(usuarioId: string, mes: string) {
  const [leido, setLeido] = useState<{ mes: string; movimientos: MovimientoPersonal[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);

  const recargar = useCallback(async (): Promise<boolean> => {
    // Al cambiar rápido de mes, solo cuenta la última lectura.
    const mio = ++turno.current;
    try {
      const movimientos = await leerMovimientosDelMes(supabase(), usuarioId, mes);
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
      setMovimiento(await obtenerMovimiento(supabase(), id));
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
