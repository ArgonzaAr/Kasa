"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { obtenerMiFamilia, type MiFamilia } from "@kasa/compartido/datos";
import { supabase } from "./supabase";

interface ValorCuenta {
  sesion: Session | null;
  familia: MiFamilia | null;
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
}

const Contexto = createContext<ValorCuenta>({ sesion: null, familia: null, cargando: true, error: null, recargar: async () => {} });

/** Sesión, familia y rol. El rol se vuelve a leer al recargar (supuesto T1). */
export function ProveedorCuenta({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [sesionLista, setSesionLista] = useState(false);
  const [familia, setFamilia] = useState<MiFamilia | null>(null);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const usuarioId = sesion?.user.id ?? null;

  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setSesionLista(true);
    });
    const { data } = supabase().auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const leer = useCallback(async (id: string) => {
    try {
      setFamilia(await obtenerMiFamilia(supabase(), id));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargadoPara(id);
    }
  }, []);

  useEffect(() => {
    if (!usuarioId) return;
    obtenerMiFamilia(supabase(), usuarioId).then(
      (f) => { setFamilia(f); setError(null); setCargadoPara(usuarioId); },
      (e: Error) => { setError(e.message); setCargadoPara(usuarioId); },
    );
  }, [usuarioId]);

  const recargar = useCallback(async () => {
    if (usuarioId) await leer(usuarioId);
  }, [usuarioId, leer]);

  // La familia que se muestra es siempre la de la sesión actual: al cambiar de cuenta se espera a leerla.
  const lista = !!usuarioId && cargadoPara === usuarioId;
  const cargando = !sesionLista || (!!usuarioId && !lista);
  const valor = { sesion, familia: lista ? familia : null, cargando, error: lista ? error : null, recargar };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useCuenta = () => useContext(Contexto);

let saliendo = false;

/** Cierra la sesión y lleva a la portada (sin pasar antes por Entrar). */
export async function cerrarSesion() {
  saliendo = true;
  await supabase().auth.signOut();
  window.location.replace("/");
}

/** Para páginas que piden sesión y familia: si falta alguna, lleva a entrar o a empezar. */
export function useFamiliaRequerida() {
  const cuenta = useCuenta();
  const { sesion, familia, cargando, error } = cuenta;
  useEffect(() => {
    if (cargando || error || saliendo) return;
    if (!sesion) window.location.replace("/entrar");
    else if (!familia) window.location.replace("/empezar");
  }, [cargando, sesion, familia, error]);
  return cuenta;
}
