import { useCallback, useRef, useState } from "react";
import { router, type Href } from "expo-router";
import type { CuentaCompartida, MovimientoCuenta } from "@kasa/compartido/dominio";
import { leerSaldosCuentas, listarCuentas, listarMovimientosCuenta, obtenerCuenta } from "@kasa/compartido/datos";
import { supabase } from "../../datos/supabase";
import { useAlDia } from "../finanzas/datos";

export { useAdulto } from "../saldos/datos";

/** Las cuentas de la familia con su saldo (RN-13). Igual que en web. */
export function useCuentas(familiaId: string, activo = true) {
  const [leido, setLeido] = useState<{ cuentas: CuentaCompartida[]; saldos: Map<string, number> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);
  const recargar = useCallback(async (): Promise<boolean> => {
    if (!activo) return false;
    const mio = ++turno.current;
    try {
      const [cuentas, saldos] = await Promise.all([listarCuentas(supabase, familiaId), leerSaldosCuentas(supabase, familiaId)]);
      if (mio !== turno.current) return false;
      setLeido({ cuentas, saldos });
      setError(null);
      return true;
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
      return false;
    }
  }, [familiaId, activo]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

/** Una cuenta con su saldo, sus movimientos y las demás (para transferir). */
export function useCuenta(id: string, familiaId: string) {
  const [leido, setLeido] = useState<{ cuenta: CuentaCompartida | null; saldo: number; movimientos: MovimientoCuenta[]; cuentas: CuentaCompartida[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async (): Promise<boolean> => {
    try {
      const [cuenta, movimientos, cuentas, saldos] = await Promise.all([
        obtenerCuenta(supabase, id), listarMovimientosCuenta(supabase, id), listarCuentas(supabase, familiaId), leerSaldosCuentas(supabase, familiaId),
      ]);
      setLeido({ cuenta, saldo: saldos.get(id) ?? 0, movimientos, cuentas });
      setError(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }, [id, familiaId]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

let avisoPendiente: string | null = null;
export const dejarAviso = (texto: string) => {
  avisoPendiente = texto;
};
export const tomarAviso = () => {
  const a = avisoPendiente;
  avisoPendiente = null;
  return a;
};

export const irA = (ruta: string) => router.push(ruta as Href);
/** Regresa dentro de la pila de Finanzas. */
export const volverA = (ruta: string) => router.dismissTo(ruta as Href);
