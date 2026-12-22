"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SECCIONES, SECCIONES_ANTES_DEL_MAS, seccionDeRuta } from "@kasa/compartido/navegacion";
import { obtenerFicha } from "@kasa/compartido/datos";
import type { ColorIntegrante } from "@kasa/compartido/tokens";
import { Avatar } from "@/componentes/Avatar";
import { Icono } from "@/componentes/Icono";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { EVENTO_PERFIL, useAgregar } from "./Agregar";
import s from "./navegacion.module.css";

/** En el portal, Perfil se llama "Familia y ajustes", como en el prototipo (SPEC 14). */
const nombreEnPortal = (clave: string, nombre: string) => (clave === "perfil" ? "Familia y ajustes" : nombre);

/**
 * Navegación del portal (prototipo, SPEC 14): barra lateral con Kasa y el nombre de la
 * familia, las seis secciones y, abajo, quien usa la app. Agregar vive en el encabezado de
 * cada página. En pantallas angostas se vuelve barra inferior con el + al centro, como en
 * el teléfono. La sección actual se marca con aria-current, negritas y una barra, no solo
 * con color.
 */
export function Navegacion() {
  const ruta = usePathname();
  const actual = seccionDeRuta(ruta);
  const { abrir, abierto, conEncabezado } = useAgregar();
  const { sesion, familia } = useCuenta();
  const [yo, setYo] = useState<{ nombre: string; color: ColorIntegrante | null; fotoRuta: string | null } | null>(null);
  const yoId = sesion?.user.id;
  useEffect(() => {
    if (!yoId) return;
    const leer = () => obtenerFicha(supabase(), yoId).then((p) => setYo({ nombre: p.nombre, color: p.color, fotoRuta: p.foto_ruta }), () => {});
    void leer();
    // Al guardar Editar mi perfil se vuelve a leer; no en cada cambio de página.
    window.addEventListener(EVENTO_PERFIL, leer);
    return () => window.removeEventListener(EVENTO_PERFIL, leer);
  }, [yoId]);

  return (
    <nav className={s.barra} aria-label="Principal">
      <div className={s.cabeza}>
        <Link href="/inicio" className={s.marca} aria-label="Kasa, ir a Inicio">
          <svg width="40" height="12" viewBox="0 0 166 38" aria-hidden="true">
            <path d="M 8 33 L 83 5 L 158 33" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
          <span>Kasa</span>
        </Link>
        {familia ? <span className={s.familia}>{familia.nombre}</span> : null}
      </div>
      <ul className={s.lista}>
        {/* En las pantallas de detalle y formularios no hay encabezado: Agregar va aquí. */}
        <li className={`${s.itemAgregar} ${conEncabezado ? "" : s.itemAgregarSuelto}`} style={{ "--orden": SECCIONES_ANTES_DEL_MAS + 1 } as React.CSSProperties}>
          <button type="button" className={s.agregar} aria-label="Agregar" aria-haspopup="dialog" aria-expanded={abierto} onClick={abrir}>
            <Icono nombre="mas" />
            <span className={s.textoAgregar}>Agregar</span>
          </button>
        </li>
        {SECCIONES.map((x, i) => (
          <li key={x.clave} style={{ "--orden": i < SECCIONES_ANTES_DEL_MAS ? i + 1 : i + 2 } as React.CSSProperties}>
            <Link href={x.ruta} className={s.enlace} aria-current={actual === x.clave ? "page" : undefined}>
              <Icono nombre={x.icono} />
              <span className={s.nombreLargo}>{nombreEnPortal(x.clave, x.nombre)}</span>
              <span className={s.nombreCorto}>{x.nombre}</span>
            </Link>
          </li>
        ))}
      </ul>
      {yo ? (
        <Link href="/perfil" className={s.yo} aria-label={`${yo.nombre}, ir a Familia y ajustes`}>
          <Avatar nombre={yo.nombre} color={yo.color} fotoRuta={yo.fotoRuta} tamano={32} />
          <span className={s.yoNombre}>{yo.nombre}</span>
        </Link>
      ) : null}
    </nav>
  );
}
