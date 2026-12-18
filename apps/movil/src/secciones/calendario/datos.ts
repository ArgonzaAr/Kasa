import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { sumarDias } from "@kasa/compartido/dominio";
import {
  escucharEventos, leerAnticipacion, leerCalendario, obtenerEvento, personasDeLaFamilia,
  type Anticipacion, type Evento, type Persona,
} from "@kasa/compartido/datos";
import { supabase } from "../../datos/supabase";

/**
 * Corre `recargar` al entrar a la pantalla, al reconectar y al volver la app a primer plano;
 * `alCambiar` con cada cambio en vivo. Mismo comportamiento que en web.
 */
function useAlDia(recargar: () => Promise<void>, alCambiar: Parameters<typeof escucharEventos>[1]["alCambiar"]) {
  useFocusEffect(useCallback(() => {
    void recargar();
  }, [recargar]));
  useEffect(() => {
    const dejar = escucharEventos(supabase, { alCambiar, alConectar: () => void recargar() });
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void recargar();
    });
    return () => {
      dejar();
      sub.remove();
    };
  }, [recargar, alCambiar]);
}

/** Lo que hay en el calendario entre dos días (en milisegundos, `hasta` sin incluir), al día. null mientras carga. */
export function useCalendario(familiaId: string, desde: number, hasta: number) {
  const [leido, setLeido] = useState<{ desde: number; hasta: number; eventos: Evento[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    // Al cambiar rápido de mes, solo cuenta la última lectura.
    const mio = ++turno.current;
    try {
      const eventos = await leerCalendario(supabase, familiaId, { desde: new Date(desde), hasta: new Date(hasta) });
      if (mio !== turno.current) return;
      setLeido({ desde, hasta, eventos });
      setError(null);
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
    }
  }, [familiaId, desde, hasta]);

  const alCambiar = useCallback<Parameters<typeof escucharEventos>[1]["alCambiar"]>((c) => {
    if (c.tipo === "guardado") return void recargar();
    // Los borrados llegan de cualquiera: si no lo tengo, no pasa nada.
    setLeido((l) => (l?.eventos.some((e) => e.id === c.id) ? { ...l, eventos: l.eventos.filter((e) => e.id !== c.id) } : l));
  }, [recargar]);

  useAlDia(recargar, alCambiar);
  // Al ampliar la agenda se conserva lo ya leído; al cambiar de mes, no.
  return { eventos: leido && leido.desde === desde ? leido.eventos : null, error, recargar };
}

export interface EventoAbierto {
  evento: Evento;
  anticipacion: Anticipacion;
}

/** Un evento con mi aviso, al día. `undefined` mientras carga; null si no existe o no lo puedo ver. */
export function useEvento(id: string, usuarioId: string) {
  const [abierto, setAbierto] = useState<EventoAbierto | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      const evento = await obtenerEvento(supabase, id);
      setAbierto(evento ? { evento, anticipacion: await leerAnticipacion(supabase, usuarioId, id) } : null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id, usuarioId]);

  const alCambiar = useCallback<Parameters<typeof escucharEventos>[1]["alCambiar"]>((c) => {
    if (c.id !== id) return;
    if (c.tipo === "borrado") setAbierto(null);
    else void recargar();
  }, [id, recargar]);

  useAlDia(recargar, alCambiar);
  return { abierto, error, recargar };
}

/** Nombre de cada persona de la familia, para decir de quién es cada evento. */
export function usePersonas(familiaId: string) {
  const [personas, setPersonas] = useState<Map<string, Persona>>(new Map());
  useEffect(() => {
    let vigente = true;
    personasDeLaFamilia(supabase, familiaId).then((p) => vigente && setPersonas(p), () => {});
    return () => {
      vigente = false;
    };
  }, [familiaId]);
  return personas;
}

/** Hoy a las 0:00; se corrige al volver la app a primer plano si ya cambió el día. */
export function useHoy(): Date {
  const [hoy, setHoy] = useState(() => sumarDias(new Date(), 0));
  useEffect(() => {
    const sub = AppState.addEventListener("change", () => setHoy((h) => {
      const nuevo = sumarDias(new Date(), 0);
      return nuevo.getTime() === h.getTime() ? h : nuevo;
    }));
    return () => sub.remove();
  }, []);
  return hoy;
}

// Aviso temporal ("Evento guardado") que el calendario muestra al volver de guardar o borrar.
let avisoPendiente: string | null = null;
export const dejarAviso = (texto: string) => {
  avisoPendiente = texto;
};
export const tomarAviso = () => {
  const a = avisoPendiente;
  avisoPendiente = null;
  return a;
};
export const avisoGuardado = (recordatorioGuardado: boolean) =>
  recordatorioGuardado ? "Evento guardado" : "Evento guardado, pero no se pudo guardar el recordatorio. Ábrelo para intentarlo otra vez.";

/** Regresa al Calendario dentro de su pila, venga de ahí o del +. */
export const irACalendario = () => router.dismissTo("/calendario" as Href);
