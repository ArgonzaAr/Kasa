"use client";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { AVISO_PRONTO, accionesParaRol } from "@kasa/compartido/navegacion";
import { esAdulto } from "@kasa/compartido/dominio";
import { Dialogo } from "@/componentes/Dialogo";
import { Icono } from "@/componentes/Icono";
import { useCuenta } from "@/lib/cuenta";
import { accionesAgregar } from "./acciones";
import s from "./navegacion.module.css";

const Contexto = createContext<{ abrir: () => void; abierto: boolean }>({ abrir: () => {}, abierto: false });

/** Abre el diálogo Agregar desde la barra o desde el encabezado de cualquier página (SPEC 14). */
export const useAgregar = () => useContext(Contexto);

export function ProveedorAgregar({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const abrir = useCallback(() => setAbierto(true), []);
  const valor = useMemo(() => ({ abrir, abierto }), [abrir, abierto]);
  // Un Menor no ve las acciones que son solo de adultos (Por pagar).
  const { familia } = useCuenta();
  const acciones = accionesParaRol(accionesAgregar, esAdulto(familia?.rol));
  return (
    <Contexto.Provider value={valor}>
      {children}
      <Dialogo abierto={abierto} alCerrar={() => setAbierto(false)} titulo="Agregar" descripcion="¿Qué quieres agregar?">
        <ul className={s.acciones}>
          {acciones.map((a) => (
            <li key={a.clave}>
              <Link href={a.ruta} className={s.accion} onClick={() => setAbierto(false)}>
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
    </Contexto.Provider>
  );
}
