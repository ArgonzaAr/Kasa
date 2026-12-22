"use client";
import { useCallback, useState } from "react";
import type { Asignacion, Categoria, DineroMenor, Gasto } from "@kasa/compartido/dominio";
import {
  leerDineroMenor, listarAsignaciones, listarCategorias, listarGastosDelMenor, listarIntegrantes, personasDeLaFamilia, type Integrante, type Persona,
} from "@kasa/compartido/datos";
import { supabase } from "@/lib/supabase";
import { useAlDia } from "@/secciones/finanzas/datos";

export interface DineroLeido {
  dinero: DineroMenor;
  asignaciones: Asignacion[];
  gastos: Gasto[];
  categorias: Categoria[];
  personas: Map<string, Persona>;
}

/** El dinero de un Menor: saldo, lo que recibió y sus gastos. El Menor solo puede pedir el suyo. */
export function useDineroDe(familiaId: string, menorId: string) {
  const [leido, setLeido] = useState<DineroLeido | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async (): Promise<boolean> => {
    try {
      const [dinero, asignaciones, gastos, categorias, personas] = await Promise.all([
        leerDineroMenor(supabase(), familiaId, menorId), listarAsignaciones(supabase(), familiaId, menorId), listarGastosDelMenor(supabase(), familiaId, menorId),
        listarCategorias(supabase(), familiaId), personasDeLaFamilia(supabase(), familiaId),
      ]);
      setLeido({ dinero, asignaciones, gastos, categorias, personas });
      setError(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }, [familiaId, menorId]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

/** Los Menores de la familia con su saldo, para la tarjeta de los adultos. */
export function useMenores(familiaId: string) {
  const [menores, setMenores] = useState<{ menor: Integrante; saldo: number }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    try {
      const integrantes = (await listarIntegrantes(supabase(), familiaId)).filter((i) => i.rol === "menor");
      const saldos = await Promise.all(integrantes.map((m) => leerDineroMenor(supabase(), familiaId, m.id)));
      setMenores(integrantes.map((menor, k) => ({ menor, saldo: saldos[k]?.saldoCentavos ?? 0 })));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familiaId]);
  useAlDia(recargar);
  return { menores, error, recargar };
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
