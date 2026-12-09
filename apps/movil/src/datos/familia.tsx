import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { obtenerMiFamilia, type MiFamilia } from "@kasa/compartido/datos";
import { supabase } from "./supabase";
import { useSesion } from "./sesion";

interface ValorFamilia {
  familia: MiFamilia | null;
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
}

const ContextoFamilia = createContext<ValorFamilia>({ familia: null, cargando: true, error: null, recargar: async () => {} });

/** Familia y rol de quien inició sesión. El rol se vuelve a leer al recargar (supuesto T1). */
export function ProveedorFamilia({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  const usuarioId = sesion?.user.id;
  const [familia, setFamilia] = useState<MiFamilia | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    if (!usuarioId) {
      setFamilia(null);
      setCargando(false);
      return;
    }
    setCargando(true);
    try {
      setFamilia(await obtenerMiFamilia(supabase, usuarioId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }, [usuarioId]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  return <ContextoFamilia.Provider value={{ familia, cargando, error, recargar }}>{children}</ContextoFamilia.Provider>;
}

export const useFamilia = () => useContext(ContextoFamilia);
