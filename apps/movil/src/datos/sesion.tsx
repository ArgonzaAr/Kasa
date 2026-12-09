import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

interface ValorSesion {
  sesion: Session | null;
  cargando: boolean;
}

const ContextoSesion = createContext<ValorSesion>({ sesion: null, cargando: true });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setCargando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return <ContextoSesion.Provider value={{ sesion, cargando }}>{children}</ContextoSesion.Provider>;
}

export const useSesion = () => useContext(ContextoSesion);
