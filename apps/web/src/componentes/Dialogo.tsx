"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icono } from "./Icono";
import s from "./dialogo.module.css";

/**
 * Diálogo web (componentes base). Usa <dialog> nativo: atrapa el foco, cierra con Escape
 * y devuelve el foco a quien lo abrió. También cierra al tocar fuera. En pantallas
 * angostas se muestra como hoja inferior.
 */
export function Dialogo({ abierto, alCerrar, titulo, descripcion, children }:
  { abierto: boolean; alCerrar: () => void; titulo: string; descripcion?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog ref={ref} className={s.dialogo} aria-labelledby={`${id}-t`} aria-describedby={descripcion ? `${id}-d` : undefined}
      onClose={alCerrar} onClick={(e) => { if (e.target === e.currentTarget) alCerrar(); }}>
      <div className={s.contenido}>
        <header className={s.encabezado}>
          <div>
            <h2 id={`${id}-t`} className={s.titulo}>{titulo}</h2>
            {descripcion ? <p id={`${id}-d`} className={s.descripcion}>{descripcion}</p> : null}
          </div>
          <button type="button" className={s.cerrar} aria-label="Cerrar" onClick={alCerrar}>
            <Icono nombre="cerrar" />
          </button>
        </header>
        {abierto ? children : null}
      </div>
    </dialog>
  );
}
