"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { clavesColorIntegrante, coloresIntegrante, type ColorIntegrante } from "@kasa/compartido/tokens";
import s from "./formulario.module.css";

export function Segmentado<T extends string>({ opciones, valor, alCambiar, etiqueta }:
  { opciones: { valor: T; texto: string }[]; valor: T; alCambiar: (v: T) => void; etiqueta: string }) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={s.segmentado}>
      {opciones.map((o) => (
        <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} className={s.segmento} onClick={() => alCambiar(o.valor)}>
          {o.texto}
        </button>
      ))}
    </div>
  );
}

export function SelectorColor({ valor, alCambiar, ocupados = [] }:
  { valor: ColorIntegrante | null; alCambiar: (c: ColorIntegrante) => void; ocupados?: ColorIntegrante[] }) {
  return (
    <div role="radiogroup" aria-label="Color" className={s.colores}>
      {clavesColorIntegrante.map((c) => {
        const ocupado = ocupados.includes(c) && c !== valor;
        return (
          <button key={c} type="button" role="radio" aria-checked={c === valor} className={s.color}
            aria-label={`${coloresIntegrante[c].nombre}${ocupado ? ", ya lo usa alguien" : ""}`}
            style={{ background: coloresIntegrante[c].hex, opacity: ocupado ? 0.55 : 1 }} onClick={() => alCambiar(c)}>
            {c === valor ? "✓" : ""}
          </button>
        );
      })}
    </div>
  );
}

export function Fila({ izquierda, titulo, detalle, alPresionar, href, children }:
  { izquierda?: ReactNode; titulo: string; detalle?: string; alPresionar?: () => void; href?: string; children?: ReactNode }) {
  const contenido = (
    <>
      {izquierda}
      <span className={s.filaTexto}>
        <span className={s.filaTitulo}>{titulo}</span>
        {detalle ? <span className={s.filaDetalle}>{detalle}</span> : null}
      </span>
      {children}
    </>
  );
  if (href) return <Link className={s.fila} href={href}>{contenido}</Link>;
  if (alPresionar) return <button type="button" className={s.fila} onClick={alPresionar}>{contenido}</button>;
  return <div className={s.fila}>{contenido}</div>;
}
