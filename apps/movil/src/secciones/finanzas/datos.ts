import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import type { Categoria, CuentaCompartida, Gasto, Parte } from "@kasa/compartido/dominio";
import {
  compraDeGasto, leerDivision, leerDivisionPredeterminada, leerGastosDelMes, leerResumenGastos, listarCategorias, listarCuentas, listarIntegrantes, obtenerGasto,
  personasDeLaFamilia, type Integrante, type Persona, type ResumenGastos,
} from "@kasa/compartido/datos";
import { supabase } from "../../datos/supabase";

/** Corre `recargar` al entrar a la pantalla y al volver la app a primer plano. Los gastos no van en vivo (SPEC 07). */
export function useAlDia(recargar: () => Promise<unknown>) {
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

export interface MesLeido {
  mes: string;
  gastos: Gasto[];
  categorias: Categoria[];
  personas: Map<string, Persona>;
}

/**
 * Los gastos de un mes con sus categorías y nombres. `leido` es null mientras carga otro mes;
 * al refrescar el mismo, lo que ya se veía se queda. `recargar` dice si se pudo.
 */
export function useGastosDelMes(familiaId: string, mes: string) {
  const [leido, setLeido] = useState<MesLeido | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);

  const recargar = useCallback(async (): Promise<boolean> => {
    // Al cambiar rápido de mes, solo cuenta la última lectura.
    const mio = ++turno.current;
    try {
      const [gastos, categorias, personas] = await Promise.all([
        leerGastosDelMes(supabase, familiaId, mes), listarCategorias(supabase, familiaId), personasDeLaFamilia(supabase, familiaId),
      ]);
      if (mio !== turno.current) return false;
      setLeido({ mes, gastos, categorias, personas });
      setError(null);
      return true;
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
      return false;
    }
  }, [familiaId, mes]);

  useAlDia(recargar);
  return { leido: leido?.mes === mes ? leido : null, error, recargar };
}

/**
 * Lo que necesita el formulario: categorías, integrantes y, con `yo`, la última forma de
 * dividir que usé (RF-37). null mientras carga.
 */
export function useOpcionesGasto(familiaId: string, yo?: string) {
  const [opciones, setOpciones] = useState<{
    categorias: Categoria[]; integrantes: Integrante[]; predeterminada: unknown; cuentas: CuentaCompartida[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    try {
      // Las cuentas solo las ve un adulto; a un Menor la base le devuelve ninguna (SPEC 10).
      const [categorias, integrantes, predeterminada, cuentas] = await Promise.all([
        listarCategorias(supabase, familiaId), listarIntegrantes(supabase, familiaId), yo ? leerDivisionPredeterminada(supabase, yo) : null,
        listarCuentas(supabase, familiaId),
      ]);
      setOpciones({ categorias, integrantes, predeterminada, cuentas });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familiaId, yo]);
  useAlDia(recargar);
  return { opciones, error, recargar };
}

export type CompraDeGasto = Awaited<ReturnType<typeof compraDeGasto>>;

/**
 * Un gasto con sus partes y, si salió de una lista, de cuál (SPEC 09). `undefined` mientras
 * carga; `gasto` null si no existe o no lo puedo ver.
 */
export function useGasto(id: string, familiaId: string) {
  const [leido, setLeido] = useState<{ gasto: Gasto | null; partes: Parte[]; compra: CompraDeGasto; personas: Map<string, Persona> } | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    try {
      const [gasto, partes, compra, personas] = await Promise.all([
        obtenerGasto(supabase, id), leerDivision(supabase, id), compraDeGasto(supabase, id), personasDeLaFamilia(supabase, familiaId),
      ]);
      setLeido({ gasto, partes, compra, personas });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id, familiaId]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

/** Lo gastado en el mes y en el anterior, para Inicio. Sin `activo` (un Menor) no lee nada. null mientras carga. */
export function useResumenGastos(familiaId: string, hoy: string, activo: boolean) {
  const [resumen, setResumen] = useState<ResumenGastos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    if (!activo) return;
    try {
      setResumen(await leerResumenGastos(supabase, familiaId, hoy));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familiaId, hoy, activo]);
  useAlDia(recargar);
  return { resumen, error, recargar };
}

// Aviso temporal ("Gasto guardado") que Finanzas muestra al volver de guardar o borrar.
let avisoPendiente: string | null = null;
export const dejarAviso = (texto: string) => {
  avisoPendiente = texto;
};
export const tomarAviso = () => {
  const a = avisoPendiente;
  avisoPendiente = null;
  return a;
};

/** Regresa a Finanzas dentro de su pila, venga de ahí, de Inicio o del +. */
export const irAFinanzas = () => router.dismissTo("/finanzas" as Href);
