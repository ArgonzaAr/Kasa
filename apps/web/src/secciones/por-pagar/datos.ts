"use client";
import { useCallback, useRef, useState } from "react";
import type { Categoria, CuentaCompartida, CuentaPorPagar } from "@kasa/compartido/dominio";
import {
  leerResumenPorPagar, listarCategorias, listarCuentas, listarCuentasPorPagar, listarIntegrantes, obtenerCuentaPorPagar, type Integrante,
} from "@kasa/compartido/datos";
import { supabase } from "@/lib/supabase";
import { useAlDia } from "@/secciones/finanzas/datos";

export { useAdulto } from "@/secciones/saldos/datos";

/** Las cuentas por pagar abiertas y las pagadas recientes. Sin `activo` (un Menor) no lee. */
export function usePorPagar(familiaId: string, hoy: string, activo = true) {
  const [cuentas, setCuentas] = useState<CuentaPorPagar[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);
  const recargar = useCallback(async (): Promise<boolean> => {
    if (!activo) return false;
    const mio = ++turno.current;
    try {
      const c = await listarCuentasPorPagar(supabase(), familiaId, hoy);
      if (mio !== turno.current) return false;
      setCuentas(c);
      setError(null);
      return true;
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
      return false;
    }
  }, [familiaId, hoy, activo]);
  useAlDia(recargar);
  return { cuentas, error, recargar };
}

/** Una cuenta por pagar y lo que necesita pagarla: categorías, adultos y cuentas compartidas. */
export function useCuentaPorPagar(id: string, familiaId: string) {
  const [leido, setLeido] = useState<{
    cuenta: CuentaPorPagar | null; categorias: Categoria[]; integrantes: Integrante[]; cuentas: CuentaCompartida[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    try {
      const [cuenta, categorias, integrantes, cuentas] = await Promise.all([
        obtenerCuentaPorPagar(supabase(), id), listarCategorias(supabase(), familiaId), listarIntegrantes(supabase(), familiaId),
        listarCuentas(supabase(), familiaId),
      ]);
      setLeido({ cuenta, categorias, integrantes, cuentas });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id, familiaId]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

/** Lo vencido y lo que vence en 7 días, para Inicio. Sin `activo` (un Menor) no lee. */
export function useResumenPorPagar(familiaId: string, hoy: string, activo: boolean) {
  const [cuentas, setCuentas] = useState<CuentaPorPagar[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    if (!activo) return;
    try {
      setCuentas(await leerResumenPorPagar(supabase(), familiaId, hoy));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familiaId, hoy, activo]);
  useAlDia(recargar);
  return { cuentas, error, recargar };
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
