"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Dialogo } from "@/componentes/Dialogo";
import { useCuenta } from "@/lib/cuenta";
import { AgregarRapido, TITULOS, type Paso } from "./AgregarRapido";
import s from "./navegacion.module.css";

interface ValorAgregar {
  abrir: () => void;
  abierto: boolean;
  /** Si la página tiene EncabezadoPagina (con su propio Agregar). */
  conEncabezado: boolean;
  avisarEncabezado: (presente: boolean) => void;
}
const Contexto = createContext<ValorAgregar>({ abrir: () => {}, abierto: false, conEncabezado: false, avisarEncabezado: () => {} });

/**
 * Páginas que muestran EncabezadoPagina (con su propio Agregar) en cuanto cargan. Con la
 * ruta se sabe antes de que el encabezado se monte, y la barra no enseña un Agregar que
 * salta al encabezado un instante después. Las demás avisan al montarlo.
 */
const RUTAS_CON_ENCABEZADO = new Set(["/inicio", "/calendario", "/listas", "/notas", "/finanzas", "/finanzas/personal", "/perfil"]);
export const rutaConEncabezado = (ruta: string) => {
  const limpia = ruta.replace(/\/+$/, "") || "/";
  // Una lista o una nota abierta viven en el marco de su sección, con su encabezado (SPEC 18 y 19).
  return RUTAS_CON_ENCABEZADO.has(limpia) || /^\/(listas|notas)\/[0-9a-f-]{36}$/.test(limpia);
};

/** Se dispara al guardar Editar mi perfil, para que la ficha de la barra se ponga al día. */
export const EVENTO_PERFIL = "kasa:perfil";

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
  const [encabezados, setEncabezados] = useState(0);
  const avisarEncabezado = useCallback((presente: boolean) => setEncabezados((n) => n + (presente ? 1 : -1)), []);
  const ruta = usePathname();
  const conEncabezado = encabezados > 0 || rutaConEncabezado(ruta);
  const valor = useMemo(() => ({ abrir, abierto, conEncabezado, avisarEncabezado }), [abrir, abierto, conEncabezado, avisarEncabezado]);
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
