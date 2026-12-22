import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { escucharListas, listarListas, type ResumenLista } from "@kasa/compartido/datos";
import { supabase } from "../../datos/supabase";

/**
 * Resumen de las listas que puedo ver (pendientes y total), al día en vivo (RF-21). null
 * mientras carga. Lo usan Listas e Inicio. Igual que en web.
 */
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

  // Al entrar a la pestaña y al volver la app a primer plano se relee.
  useFocusEffect(useCallback(() => void recargar(), [recargar]));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void recargar();
    });
    return () => sub.remove();
  }, [recargar]);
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
