"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AVISO_PRONTO, SECCIONES, SECCIONES_ANTES_DEL_MAS, accionesParaRol, seccionDeRuta } from "@kasa/compartido/navegacion";
import { esAdulto } from "@kasa/compartido/dominio";
import { useCuenta } from "@/lib/cuenta";
import { Icono } from "@/componentes/Icono";
import { Dialogo } from "@/componentes/Dialogo";
import { accionesAgregar } from "./acciones";
import s from "./navegacion.module.css";

/**
 * Navegación del portal (especificación, sección 2): barra lateral con Agregar arriba y
 * las seis secciones. En pantallas angostas se vuelve barra inferior con el + al centro,
 * como en el teléfono. La sección actual se marca con aria-current, texto en negritas y
 * una barra, no solo con color.
 */
export function Navegacion() {
  const ruta = usePathname();
  const actual = seccionDeRuta(ruta);
  const [agregando, setAgregando] = useState(false);
  // Un Menor no ve las acciones que son solo de adultos (Por pagar).
  const { familia } = useCuenta();
  const acciones = accionesParaRol(accionesAgregar, esAdulto(familia?.rol));

  return (
    <>
      <nav className={s.barra} aria-label="Principal">
        <Link href="/inicio" className={s.marca} aria-label="Kasa, ir a Inicio">
          <svg width="40" height="12" viewBox="0 0 166 38" aria-hidden="true">
            <path d="M 8 33 L 83 5 L 158 33" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
          <span>Kasa</span>
        </Link>
        <ul className={s.lista}>
          <li className={s.itemAgregar} style={{ "--orden": SECCIONES_ANTES_DEL_MAS + 1 } as React.CSSProperties}>
            <button type="button" className={s.agregar} aria-haspopup="dialog" aria-expanded={agregando} onClick={() => setAgregando(true)}>
              <Icono nombre="mas" />
              <span className={s.textoAgregar}>Agregar</span>
            </button>
          </li>
          {SECCIONES.map((x, i) => (
            <li key={x.clave} style={{ "--orden": i < SECCIONES_ANTES_DEL_MAS ? i + 1 : i + 2 } as React.CSSProperties}>
              <Link href={x.ruta} className={s.enlace} aria-current={actual === x.clave ? "page" : undefined}>
                <Icono nombre={x.icono} />
                <span>{x.nombre}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Dialogo abierto={agregando} alCerrar={() => setAgregando(false)} titulo="Agregar" descripcion="¿Qué quieres agregar?">
        <ul className={s.acciones}>
          {acciones.map((a) => (
            <li key={a.clave}>
              <Link href={a.ruta} className={s.accion} onClick={() => setAgregando(false)}>
                <span className={s.accionIcono}><Icono nombre={a.icono} /></span>
                <span className={s.accionTexto}>
                  <span className={s.accionNombre}>{a.nombre}</span>
                  <span className={s.accionDetalle}>{a.disponible ? a.descripcion : AVISO_PRONTO}</span>
                </span>
                <Icono nombre="siguiente" tamano={20} />
              </Link>
            </li>
          ))}
        </ul>
      </Dialogo>
    </>
  );
}
