"use client";
import type { ReactNode } from "react";
import { useCuenta } from "@/lib/cuenta";
import { useAgregar } from "@/navegacion/Agregar";
import { Icono } from "./Icono";
import s from "./encabezado.module.css";

/**
 * Encabezado de cada sección del portal (SPEC 14, prototipo): antetítulo y título a la
 * izquierda; a la derecha, lo propio de la sección y Agregar.
 */
export function EncabezadoPagina({ antetitulo, titulo, children }: { antetitulo?: string; titulo: string; children?: ReactNode }) {
  const { abrir, abierto } = useAgregar();
  // Sin antetítulo, el nombre de la familia, como en el prototipo.
  const { familia } = useCuenta();
  antetitulo ??= familia?.nombre ?? "";
  return (
    <header className={s.encabezado}>
      <div className={s.textos}>
        <span className={s.antetitulo}>{antetitulo}</span>
        <h1 className={s.titulo}>{titulo}</h1>
      </div>
      <div className={s.derecha}>
        {children}
        <button type="button" className={s.agregar} aria-haspopup="dialog" aria-expanded={abierto} onClick={abrir}>
          <Icono nombre="mas" tamano={20} />Agregar
        </button>
      </div>
    </header>
  );
}
