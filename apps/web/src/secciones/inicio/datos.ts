"use client";
import { useCallback, useEffect, useState } from "react";
import {
  listarArticulos, listarIntegrantes, listarParticipantes, type Articulo, type Integrante,
} from "@kasa/compartido/datos";
import { supabase } from "@/lib/supabase";

/**
 * Datos de Inicio que no tienen ya su hook en otra sección. El calendario y las notas
 * usan `useCalendario` y `useNotas` de sus secciones, que ya escuchan en vivo.
 */

/** Corre `fn` al volver a la pestaña. */
function useAlVolver(fn: () => void) {
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") fn();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [fn]);
}

/** Resumen de las listas que puedo ver, al día en vivo (vive con Listas, SPEC 18). */
export { useListas } from "@/secciones/listas/datos";

/** Integrantes de la familia, para nombres y colores y para saber si alguien más ya se unió. null mientras carga. */
export function useIntegrantes(familiaId: string) {
  const [integrantes, setIntegrantes] = useState<Integrante[] | null>(null);
  const recargar = useCallback(async () => {
    try {
      setIntegrantes(await listarIntegrantes(supabase(), familiaId));
    } catch {
      // Sin la lista, los eventos y notas salen sin nombre; no es motivo para un error en pantalla.
    }
  }, [familiaId]);
  useEffect(() => {
    const t = setTimeout(() => void recargar(), 0);
    return () => clearTimeout(t);
  }, [recargar]);
  useAlVolver(useCallback(() => void recargar(), [recargar]));
  return integrantes;
}

/**
 * Quién va a cada evento de hoy (SPEC 16). Se relee cuando cambian los eventos; si falla, cada
 * evento cuenta para quien lo creó y no hay error en pantalla. null mientras carga.
 */
export function useParticipantes(eventoIds: readonly string[]) {
  const clave = [...new Set(eventoIds)].sort().join(",");
  const [participantes, setParticipantes] = useState<{ clave: string; mapa: Map<string, string[]> } | null>(null);
  const recargar = useCallback(async () => {
    try {
      const mapa = await listarParticipantes(supabase(), clave ? clave.split(",") : []);
      setParticipantes({ clave, mapa });
    } catch {
      setParticipantes({ clave, mapa: new Map() });
    }
  }, [clave]);
  useEffect(() => {
    const t = setTimeout(() => void recargar(), 0);
    return () => clearTimeout(t);
  }, [recargar]);
  useAlVolver(useCallback(() => void recargar(), [recargar]));
  // Mientras llega lo de los eventos nuevos, se conserva lo anterior.
  return participantes?.mapa ?? null;
}

/**
 * Artículos de la lista del súper (SPEC 16). `version` cambia con el resumen de Listas, que ya
 * escucha en vivo: al tachar o agregar, se relee. null mientras carga o sin lista.
 */
export function useArticulosSuper(listaId: string | null, version: string) {
  const [articulos, setArticulos] = useState<Articulo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    if (!listaId) return;
    try {
      setArticulos(await listarArticulos(supabase(), listaId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [listaId]);
  useEffect(() => {
    const t = setTimeout(() => void recargar(), 0);
    return () => clearTimeout(t);
  }, [recargar, version]);
  return { articulos: listaId ? articulos : null, error, recargar };
}

/** La hora actual, al minuto: Hoy y Mañana cambian solos a medianoche y lo que ya pasó se atenúa. */
export function useAhora(): Date {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 60_000);
    const alVolver = () => {
      if (document.visibilityState === "visible") setAhora(new Date());
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);
  return ahora;
}
