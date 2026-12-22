import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  escucharListas, listarArticulos, listarIntegrantes, listarListas, listarParticipantes, type Articulo, type Integrante, type ResumenLista,
} from "@kasa/compartido/datos";
import { supabase } from "../../datos/supabase";

/**
 * Datos de Inicio que no tienen ya su hook en otra sección. El calendario y las notas
 * usan `useCalendario` y `useNotas` de sus secciones, que ya escuchan en vivo.
 * Mismo comportamiento que en web (`apps/web/src/secciones/inicio/datos.ts`).
 */

/** Corre `fn` al entrar a la pestaña y al volver la app a primer plano. */
function useAlVolver(fn: () => void) {
  useFocusEffect(fn);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") fn();
    });
    return () => sub.remove();
  }, [fn]);
}

/** Resumen de las listas que puedo ver, al día en vivo. null mientras carga. */
export function useListas() {
  const [listas, setListas] = useState<ResumenLista[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recargar = useCallback(async () => {
    try {
      setListas(await listarListas(supabase));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useAlVolver(useCallback(() => void recargar(), [recargar]));
  useEffect(() => {
    // Varios cambios seguidos se juntan en una sola lectura.
    const dejar = escucharListas(supabase, () => {
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(() => void recargar(), 300);
    });
    return () => {
      if (espera.current) clearTimeout(espera.current);
      dejar();
    };
  }, [recargar]);

  return { listas, error, recargar };
}

/** Integrantes de la familia, para nombres y colores y para saber si alguien más ya se unió. null mientras carga. */
export function useIntegrantes(familiaId: string) {
  const [integrantes, setIntegrantes] = useState<Integrante[] | null>(null);
  const recargar = useCallback(async () => {
    try {
      setIntegrantes(await listarIntegrantes(supabase, familiaId));
    } catch {
      // Sin la lista, los eventos y notas salen sin nombre; no es motivo para un error en pantalla.
    }
  }, [familiaId]);
  useAlVolver(useCallback(() => void recargar(), [recargar]));
  return integrantes;
}

/**
 * Quién va a cada evento de hoy (SPEC 16). Se relee cuando cambian los eventos; si falla, cada
 * evento cuenta para quien lo creó y no hay error en pantalla. null mientras carga. Igual que en web.
 */
export function useParticipantes(eventoIds: readonly string[]) {
  const clave = [...new Set(eventoIds)].sort().join(",");
  const [participantes, setParticipantes] = useState<Map<string, string[]> | null>(null);
  const recargar = useCallback(async () => {
    try {
      setParticipantes(await listarParticipantes(supabase, clave ? clave.split(",") : []));
    } catch {
      setParticipantes(new Map());
    }
  }, [clave]);
  useAlVolver(useCallback(() => void recargar(), [recargar]));
  useEffect(() => {
    void recargar();
  }, [recargar]);
  return participantes;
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
      setArticulos(await listarArticulos(supabase, listaId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [listaId]);
  useEffect(() => {
    void recargar();
  }, [recargar, version]);
  return { articulos: listaId ? articulos : null, error, recargar };
}

/** La hora actual, al minuto: Hoy y Mañana cambian solos a medianoche y lo que ya pasó se atenúa. */
export function useAhora(): Date {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 60_000);
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") setAhora(new Date());
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, []);
  return ahora;
}
