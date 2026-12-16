import type { ReactNode } from "react";
import Link from "next/link";
import type { NombreIcono } from "@kasa/compartido/navegacion";
import { Icono } from "./Icono";
import s from "./estados.module.css";

/**
 * Estados que toda pantalla de datos debe cubrir (especificación, sección 5).
 * Mismos nombres y props que en móvil (`apps/movil/src/componentes/Estados.tsx`).
 */

/** Cargando: esqueleto, no ruedita. Anuncia "Cargando" una vez a los lectores de pantalla. */
export function Esqueleto({ filas = 3, etiqueta = "Cargando" }: { filas?: number; etiqueta?: string }) {
  return (
    <div className={s.esqueleto} role="status" aria-label={etiqueta} aria-busy="true">
      <span className={s.bloqueTitulo} />
      {Array.from({ length: filas }, (_, i) => <span key={i} className={s.bloqueFila} />)}
    </div>
  );
}

type Accion = { texto: string; href: string } | { texto: string; alPresionar: () => void };

/** Vacío: una frase y una acción. `aviso` es una etiqueta corta, por ejemplo "Llega pronto". */
export function EstadoVacio({ icono, titulo, texto, accion, aviso }:
  { icono?: NombreIcono; titulo: string; texto?: string; accion?: Accion; aviso?: string }) {
  return (
    <section className={s.vacio} aria-label={titulo}>
      {icono ? <span className={s.vacioIcono}><Icono nombre={icono} tamano={32} /></span> : null}
      {aviso ? <span className={s.aviso}>{aviso}</span> : null}
      <h2 className={s.vacioTitulo}>{titulo}</h2>
      {texto ? <p className={s.vacioTexto}>{texto}</p> : null}
      {accion ? ("href" in accion
        ? <Link className={s.vacioAccion} href={accion.href}>{accion.texto}</Link>
        : <button type="button" className={s.vacioAccion} onClick={accion.alPresionar}>{accion.texto}</button>) : null}
    </section>
  );
}

/** Error: mensaje claro y botón Reintentar. No borra nada de lo escrito: solo vuelve a pedir los datos. */
export function BannerError({ mensaje, alReintentar, children }: { mensaje: string; alReintentar?: () => void; children?: ReactNode }) {
  return (
    <div className={s.banner} role="alert">
      <p className={s.bannerTexto}>{mensaje}</p>
      {children}
      {alReintentar ? (
        <button type="button" className={s.reintentar} onClick={alReintentar}>
          <Icono nombre="reintentar" tamano={20} />
          Reintentar
        </button>
      ) : null}
    </div>
  );
}
