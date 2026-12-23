"use client";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  buscarNotas, nombreVisibilidadNota, progresoCasillas, tituloVisible, type Nota, type Visibilidad,
} from "@kasa/compartido/dominio";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { estilos } from "@/componentes/Formulario";
import { Segmentado } from "@/componentes/Opciones";
import { useCuenta } from "@/lib/cuenta";
import { useNombres, useNotas } from "./datos";
import { autoria } from "./TarjetaNota";
import n from "./notas.module.css";

/** `/notas` y `/notas/<id>` llevan el marco de dos columnas; Nueva nota, no. */
const RUTA_CON_MARCO = /^\/notas(?:\/([0-9a-f-]{36}))?\/?$/;

type Filtro = "todas" | Visibilidad;

/** Lo que el marco ya leyó, para que `/notas` abra la primera nota sin volver a pedirlas. */
const Contexto = createContext<{ notas: Nota[] | null } | null>(null);
export const useNotasDelMarco = () => useContext(Contexto);

/** Una nota en Tus notas: el título y, debajo, lo que dice de ella sin abrirla (SPEC 19). */
function ElementoNota({ nota, actual, yo, nombres }: { nota: Nota; actual: boolean; yo: string | undefined; nombres: Map<string, string> }) {
  const progreso = progresoCasillas(nota.contenido);
  const meta = [nota.fijada ? "Fijada" : null, nombreVisibilidadNota[nota.visibilidad], progreso, autoria(nota, yo, nombres)].filter(Boolean).join(" · ");
  return (
    <li>
      <Link className={n.elemento} href={`/notas/${nota.id}`} aria-current={actual ? "page" : undefined}>
        <span className={n.elementoTitulo}>{tituloVisible(nota)}</span>
        <span className={n.elementoMeta}>{meta}</span>
      </Link>
    </li>
  );
}

/**
 * Notas del prototipo (SPEC 19): Tus notas, con el buscador, a la izquierda y la nota abierta
 * a la derecha. Lo que se busca y el filtro se conservan al cambiar de nota.
 */
export function MarcoNotas({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const coincide = RUTA_CON_MARCO.exec(ruta);
  const { sesion, familia } = useCuenta();
  const yo = sesion?.user.id;
  const { notas, error, recargar } = useNotas();
  const nombres = useNombres(familia?.id);
  const [buscado, setBuscado] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const idBuscar = useId();
  if (!coincide) return <>{children}</>;

  const actual = coincide[1] ?? notas?.[0]?.id;
  const visibles = buscarNotas((notas ?? []).filter((x) => filtro === "todas" || x.visibilidad === filtro), buscado);
  const fijadas = visibles.filter((x) => x.fijada);
  const demas = visibles.filter((x) => !x.fijada);
  const grupo = (titulo: string, lista: Nota[]) => lista.length ? (
    <section className={n.grupo} aria-label={titulo}>
      <h3 className={n.grupoTitulo}>{titulo}</h3>
      <ul className={n.elementos}>
        {lista.map((x) => <ElementoNota key={x.id} nota={x} actual={x.id === actual} yo={yo} nombres={nombres} />)}
      </ul>
    </section>
  ) : null;

  return (
    <Contexto.Provider value={{ notas }}>
      <main className={estilos.pagina}>
        <div className={n.marco}>
          <EncabezadoPagina titulo="Notas">
            <Link className={n.nueva} href="/notas/nueva">+ Nueva nota</Link>
          </EncabezadoPagina>
          <div className={n.columnas}>
            <section className={n.tarjetaNotas} aria-labelledby="tus-notas">
              <h2 id="tus-notas" className={n.tarjetaTitulo}>Tus notas</h2>
              {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
              {notas === null && !error ? <Esqueleto filas={3} etiqueta="Cargando notas" /> : null}
              {notas?.length ? (
                <>
                  <label htmlFor={idBuscar} className={n.oculto}>Buscar en notas</label>
                  <input id={idBuscar} type="search" className={n.buscar} placeholder="Buscar en notas" value={buscado}
                    onChange={(e) => setBuscado(e.target.value)} autoComplete="off" />
                  <Segmentado<Filtro> etiqueta="Qué notas ver" valor={filtro} alCambiar={setFiltro}
                    opciones={[{ valor: "todas", texto: "Todas" }, { valor: "familiar", texto: "Familiares" }, { valor: "personal", texto: "Personales" }]} />
                  <div role="status" aria-live="polite" className={visibles.length ? n.oculto : n.ayuda}>
                    {visibles.length ? `${visibles.length === 1 ? "1 nota" : `${visibles.length} notas`}`
                      : buscado.trim() ? `Ninguna nota tiene «${buscado.trim()}».`
                        : filtro === "personal" ? "No tienes notas personales." : "No hay notas familiares."}
                  </div>
                  {grupo("Fijadas", fijadas)}
                  {grupo(fijadas.length ? "Las demás" : "Todas las notas", demas)}
                </>
              ) : null}
            </section>
            <div className={n.abierta}>{children}</div>
          </div>
        </div>
      </main>
    </Contexto.Provider>
  );
}
