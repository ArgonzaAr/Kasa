import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { router, type Href } from "expo-router";
import { aplicarCambio, type CambioNota, type Nota } from "@kasa/compartido/dominio";
import { listarIntegrantes, listarNotas, suscribirNotas } from "@kasa/compartido/datos";
import { supabase } from "../../datos/supabase";

/**
 * Notas que puedo ver, al día: se leen al abrir, se actualizan en vivo (Realtime) y se
 * vuelven a leer al reconectar o al volver la app a primer plano, por si algo se perdió.
 * Mismo comportamiento que en web (`apps/web/src/secciones/notas/datos.ts`).
 */
export function useNotas() {
  const [notas, setNotas] = useState<Nota[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setNotas(await listarNotas(supabase));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  /** Aplica un cambio propio antes de que llegue el eco en vivo (por ejemplo, al marcar una casilla). */
  const aplicar = useCallback((c: CambioNota) => setNotas((prev) => (prev ? aplicarCambio(prev, c) : prev)), []);

  useEffect(() => {
    void recargar();
    const dejar = suscribirNotas(supabase, { alCambiar: aplicar, alConectar: () => void recargar() });
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void recargar();
    });
    return () => {
      dejar();
      sub.remove();
    };
  }, [recargar, aplicar]);

  return { notas, error, recargar, aplicar };
}

/** Nombre de cada integrante, para decir quién escribió cada nota. */
export function useNombres(familiaId: string | undefined) {
  const [nombres, setNombres] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    if (!familiaId) return;
    let vigente = true;
    listarIntegrantes(supabase, familiaId).then(
      (l) => vigente && setNombres(new Map(l.map((i) => [i.id, i.nombre]))),
      () => {},
    );
    return () => {
      vigente = false;
    };
  }, [familiaId]);
  return nombres;
}

// Aviso temporal ("Nota guardada") que la lista muestra al volver de guardar o borrar.
let avisoPendiente: string | null = null;
export const dejarAviso = (texto: string) => {
  avisoPendiente = texto;
};
export const tomarAviso = () => {
  const a = avisoPendiente;
  avisoPendiente = null;
  return a;
};

/** Regresa a la lista de Notas dentro de su pila, venga de la lista o del +. */
export const irANotas = () => router.dismissTo("/notas" as Href);
