"use client";
import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ResumenLista } from "@kasa/compartido/datos";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { estilos } from "@/componentes/Formulario";
import { Icono } from "@/componentes/Icono";
import { useListas } from "./datos";
import s from "./listas.module.css";

/** `/listas` y `/listas/<id>` llevan el marco de dos columnas; Nueva lista y Registrar la compra, no. */
const RUTA_CON_MARCO = /^\/listas(?:\/([0-9a-f-]{36}))?\/?$/;

const Contexto = createContext<ReturnType<typeof useListas> | null>(null);
/** Las listas que el marco ya leyó, para que `/listas` abra la primera sin volver a pedirlas. */
export const useListasDelMarco = () => useContext(Contexto);

/** Lo que la pastilla dice de una lista: sus pendientes, para leer sin ver el número. */
const pendientes = (l: ResumenLista) => (l.pendientes === 1 ? "1 pendiente" : `${l.pendientes} pendientes`);

function Grupo({ titulo, listas, actual }: { titulo: string; listas: ResumenLista[]; actual: string | undefined }) {
  if (listas.length === 0) return null;
  return (
    <section className={s.grupo} aria-label={titulo}>
      <h3 className={s.grupoTitulo}>{titulo}</h3>
      <ul className={s.tusListas}>
        {listas.map((l) => (
          <li key={l.id}>
            <Link className={s.pestana} href={`/listas/${l.id}`} aria-current={l.id === actual ? "page" : undefined}
              aria-label={`${l.nombre}, ${pendientes(l)}`}>
              <span className={s.pestanaNombre}>{l.nombre}</span>
              <span className={s.pestanaCuenta} aria-hidden="true">{l.pendientes}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Listas del prototipo (SPEC 18): Tus listas a la izquierda y la lista abierta a la derecha.
 * La lectura en vivo de las listas vive aquí, así que cambiar de lista no la repite.
 */
export function MarcoListas({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const coincide = RUTA_CON_MARCO.exec(ruta);
  const leidas = useListas();
  if (!coincide) return <>{children}</>;
  const { listas, error, recargar } = leidas;
  const actual = coincide[1] ?? listas?.[0]?.id;
  return (
    <Contexto.Provider value={leidas}>
      <main className={estilos.pagina}>
        <div className={s.marco}>
          <EncabezadoPagina titulo="Listas" />
          <div className={s.columnas}>
            <section className={s.tarjetaListas} aria-labelledby="tus-listas">
              <h2 id="tus-listas" className={s.tarjetaTitulo}>Tus listas</h2>
              {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
              {listas === null && !error ? <Esqueleto filas={3} etiqueta="Cargando listas" /> : null}
              <Grupo titulo="De la familia" listas={(listas ?? []).filter((l) => l.visibilidad === "familiar")} actual={actual} />
              <Grupo titulo="Solo para ti" listas={(listas ?? []).filter((l) => l.visibilidad === "personal")} actual={actual} />
              <Link className={s.nuevaLista} href="/listas/nueva"><Icono nombre="mas" tamano={18} />Nueva lista</Link>
            </section>
            <div className={s.abierta}>{children}</div>
          </div>
        </div>
      </main>
    </Contexto.Provider>
  );
}
