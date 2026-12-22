"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Dialogo } from "@/componentes/Dialogo";
import { useCuenta } from "@/lib/cuenta";
import { AgregarRapido, TITULOS, type Paso } from "./AgregarRapido";
import s from "./navegacion.module.css";

const Contexto = createContext<{ abrir: () => void; abierto: boolean }>({ abrir: () => {}, abierto: false });

/** Abre el diálogo Agregar desde la barra o desde el encabezado de cualquier página (SPEC 14). */
export const useAgregar = () => useContext(Contexto);

/** El diálogo Agregar con su mosaico y formularios rápidos (SPEC 15), y el aviso oscuro al guardar. */
export function ProveedorAgregar({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState<Paso>("menu");
  const [vuelta, setVuelta] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const abrir = useCallback(() => {
    setPaso("menu");
    setVuelta((v) => v + 1);
    setAbierto(true);
  }, []);
  const valor = useMemo(() => ({ abrir, abierto }), [abrir, abierto]);
  const { sesion, familia } = useCuenta();
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);
  return (
    <Contexto.Provider value={valor}>
      {children}
      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo={TITULOS[paso]} descripcion={paso === "menu" ? "¿Qué quieres agregar?" : undefined}>
        {sesion && familia ? (
          <AgregarRapido key={vuelta} paso={paso} alPaso={setPaso} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol}
            alCerrar={() => setAbierto(false)}
            alGuardar={(texto) => {
              setAbierto(false);
              setAviso(texto);
            }} />
        ) : null}
      </Dialogo>
      <div role="status" aria-live="polite">
        {aviso ? (
          <p className={s.avisoGuardado}>
            <span>{aviso}</span>
            <button type="button" className={s.avisoListo} onClick={() => setAviso(null)}>Listo</button>
          </p>
        ) : null}
      </div>
    </Contexto.Provider>
  );
}
