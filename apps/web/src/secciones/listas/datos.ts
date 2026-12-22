"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { escucharListas, listarListas, type ResumenLista } from "@kasa/compartido/datos";
import { supabase } from "@/lib/supabase";

/** Resumen de las listas que puedo ver (pendientes y total), al día en vivo (RF-21). null mientras carga. Lo usan Listas e Inicio. */
export function useListas() {
  const [listas, setListas] = useState<ResumenLista[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recargar = useCallback(async () => {
    try {
      setListas(await listarListas(supabase()));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void recargar(), 0);
    // Varios cambios seguidos (por ejemplo, marcar tres artículos) se juntan en una sola lectura.
    const dejar = escucharListas(supabase(), () => {
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(() => void recargar(), 300);
    });
    return () => {
      clearTimeout(t);
      if (espera.current) clearTimeout(espera.current);
      dejar();
    };
  }, [recargar]);
  // Al volver a la pestaña se relee lo que pudo cambiar mientras no se veía.
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") void recargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [recargar]);

  return { listas, error, recargar };
}

