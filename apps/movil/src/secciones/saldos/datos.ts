import { useCallback, useEffect, useRef, useState } from "react";
import { router, type Href } from "expo-router";
import { esAdulto, type Liquidacion, type Saldo } from "@kasa/compartido/dominio";
import {
  hayDivisionesOPagos, leerSaldos, listarIntegrantes, listarLiquidaciones, personasDeLaFamilia, type Persona,
} from "@kasa/compartido/datos";
import { useFamilia } from "../../datos/familia";
import { useSesion } from "../../datos/sesion";
import { supabase } from "../../datos/supabase";
import { useAlDia } from "../finanzas/datos";

/** Quién soy y de qué familia, solo para adultos. Un Menor regresa a Finanzas (SPEC 08). Igual que en web. */
export function useAdulto(): { yo: string; familiaId: string } | null {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const esMenor = !!familia && !esAdulto(familia.rol);
  useEffect(() => {
    if (esMenor) router.replace("/finanzas" as Href);
  }, [esMenor]);
  return sesion && familia && !esMenor ? { yo: sesion.user.id, familiaId: familia.id } : null;
}

export interface SaldosLeidos {
  saldos: Saldo[];
  pagos: Liquidacion[];
  personas: Map<string, Persona>;
  /** Los adultos de la familia, para el formulario de pago. */
  adultos: string[];
  /** Quienes siguen en la familia, con cualquier rol. Los demás ya salieron. */
  actuales: Set<string>;
}

/** Quién debe a quién, el historial de pagos y los nombres. Al refrescar, lo que ya se veía se queda. */
export function useSaldos(familiaId: string) {
  const [leido, setLeido] = useState<SaldosLeidos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);
  const recargar = useCallback(async (): Promise<boolean> => {
    const mio = ++turno.current;
    try {
      const [saldos, pagos, personas, integrantes] = await Promise.all([
        leerSaldos(supabase, familiaId), listarLiquidaciones(supabase, familiaId), personasDeLaFamilia(supabase, familiaId),
        listarIntegrantes(supabase, familiaId),
      ]);
      if (mio !== turno.current) return false;
      setLeido({
        saldos, pagos, personas, adultos: integrantes.filter((i) => esAdulto(i.rol)).map((i) => i.id), actuales: new Set(integrantes.map((i) => i.id)),
      });
      setError(null);
      return true;
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
      return false;
    }
  }, [familiaId]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

/** Para la tarjeta de Finanzas: los saldos y si hay algo que mostrar. Sin `activo` (un Menor) no lee nada. */
export function useTarjetaSaldos(familiaId: string, activo: boolean) {
  const [leido, setLeido] = useState<{ saldos: Saldo[]; hay: boolean; personas: Map<string, Persona> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    if (!activo) return;
    try {
      const [saldos, hay, personas] = await Promise.all([
        leerSaldos(supabase, familiaId), hayDivisionesOPagos(supabase, familiaId), personasDeLaFamilia(supabase, familiaId),
      ]);
      setLeido({ saldos, hay: hay || saldos.length > 0, personas });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familiaId, activo]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

// Aviso temporal ("Pago registrado") que Quién debe a quién muestra al volver.
let avisoPendiente: string | null = null;
export const dejarAviso = (texto: string) => {
  avisoPendiente = texto;
};
export const tomarAviso = () => {
  const a = avisoPendiente;
  avisoPendiente = null;
  return a;
};

/** Regresa a Quién debe a quién dentro de la pila de Finanzas. */
export const irASaldos = () => router.dismissTo("/finanzas/saldos" as Href);
