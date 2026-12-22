"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  actualizarLista, agregarArticulo, borrarArticulo, borrarLista, editarArticulo, escucharLista, listarArticulos, marcarArticulo,
  obtenerLista, ordenarArticulos, personasDeLaFamilia, type Articulo, type Lista, type Persona,
} from "@kasa/compartido/datos";
import {
  AVISO_COMPRA_REGISTRADA, compraPendiente, leerPrecioYCantidad, llevaPrecio, nombreTipoLista, puedeRegistrarCompra, totalTachados, validarArticulo,
} from "@kasa/compartido/dominio";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { AvisoError, Campo, Exito, estilos } from "@/componentes/Formulario";
import { BannerError, EstadoVacio, Esqueleto } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { supabase } from "@/lib/supabase";
import { useCuenta } from "@/lib/cuenta";
import { tomarCompraRegistrada } from "./compra";
import { FilaArticulo } from "./FilaArticulo";
import { FormularioLista } from "./FormularioLista";
import s from "./listas.module.css";

/** Pone o reemplaza un artículo y deja el orden de siempre (pendientes primero). */
const conArticulo = (lista: Articulo[], a: Articulo) => ordenarArticulos([...lista.filter((x) => x.id !== a.id), a]);

/**
 * La lista abierta (SPEC 18): agregar en línea, los artículos en renglones, el carrito con
 * Terminar compra (SPEC 09) y Cambiar o borrar la lista. En vivo para todos (RF-21).
 */
export function ListaAbierta({ id, creada = false }: { id: string; creada?: boolean }) {
  const router = useRouter();
  const { sesion, familia } = useCuenta();
  const yo = sesion?.user.id;
  const familiaId = familia?.id;

  const [lista, setLista] = useState<Lista | null | undefined>(undefined);
  const [articulos, setArticulos] = useState<Articulo[] | null>(null);
  const [personas, setPersonas] = useState<Map<string, Persona>>(new Map());
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [borrada, setBorrada] = useState(false);
  // Al volver de registrar la compra (SPEC 09): el gasto, para Ver gasto.
  const [compraRegistrada, setCompraRegistrada] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setCompraRegistrada(tomarCompraRegistrada()), 0);
    return () => clearTimeout(t);
  }, []);

  const [texto, setTexto] = useState("");
  const [precio, setPrecio] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [errores, setErrores] = useState<{ texto?: string | null; precio?: string; cantidad?: string }>({});
  const [agregando, setAgregando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const enfocar = () => formulario.current?.querySelector("input")?.focus();

  const cargar = useCallback(async () => {
    try {
      const [l, a] = await Promise.all([obtenerLista(supabase(), id), listarArticulos(supabase(), id)]);
      setLista(l);
      setArticulos(a);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    if (!familiaId) return;
    personasDeLaFamilia(supabase(), familiaId).then(setPersonas, () => {});
  }, [familiaId]);

  // Primera lectura y cambios en vivo (RF-21). Al reconectar vuelve a leer lo que se perdió.
  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    const dejar = escucharLista(supabase(), id, (c) => {
      if (c.tabla === "lista") {
        if (c.tipo === "DELETE") setBorrada(true);
        else setLista(c.lista);
      } else if (c.tipo === "DELETE") {
        setArticulos((prev) => prev?.filter((a) => a.id !== c.id) ?? prev);
      } else {
        setArticulos((prev) => (prev ? conArticulo(prev, c.articulo) : prev));
      }
    }, () => void cargar());
    return () => {
      clearTimeout(t);
      dejar();
    };
  }, [id, cargar]);

  if (errorCarga && lista === undefined) {
    return <section className={s.tarjetaAbierta} aria-label="Lista abierta"><BannerError mensaje={errorCarga} alReintentar={() => void cargar()} /></section>;
  }
  if (lista === undefined || articulos === null) {
    return <section className={s.tarjetaAbierta} aria-label="Lista abierta"><Esqueleto etiqueta="Cargando la lista" /></section>;
  }
  if (lista === null || borrada) {
    return (
      <section className={s.tarjetaAbierta} aria-label="Lista abierta">
        <EstadoVacio icono="listas" titulo="Esta lista ya no existe" texto="Alguien la borró o ya no la puedes ver."
          accion={{ texto: "Volver a Listas", href: "/listas" }} />
      </section>
    );
  }

  const conPrecio = llevaPrecio(lista.tipo);
  const esDuenio = lista.duenioId === yo;
  const total = totalTachados(articulos);
  const compra = familia && puedeRegistrarCompra(familia.rol, lista) ? compraPendiente(articulos) : null;
  const enCarrito = articulos.filter((a) => a.hecho && a.gastoId === null).length;

  async function agregar(ev: FormEvent) {
    ev.preventDefault();
    const errorTexto = validarArticulo(texto);
    const r = conPrecio ? leerPrecioYCantidad(precio, cantidad) : { valores: {} };
    if (errorTexto || "error" in r) return setErrores({ texto: errorTexto, ...("error" in r ? r.error : {}) });
    setErrores({});
    setAgregando(true);
    try {
      const nuevo = await agregarArticulo(supabase(), id, { texto, ...r.valores });
      setArticulos((prev) => conArticulo(prev ?? [], nuevo));
      setTexto("");
      setPrecio("");
      setCantidad("");
      setError(null);
      enfocar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAgregando(false);
    }
  }

  async function marcar(a: Articulo, hecho: boolean) {
    // Se tacha al instante; si la base lo rechaza, regresa como estaba.
    setArticulos((prev) => (prev ? conArticulo(prev, { ...a, hecho, hechoPor: hecho ? yo ?? null : null }) : prev));
    try {
      const guardado = await marcarArticulo(supabase(), a.id, hecho);
      setArticulos((prev) => (prev ? conArticulo(prev, guardado) : prev));
      setError(null);
    } catch (e) {
      setArticulos((prev) => (prev ? conArticulo(prev, a) : prev));
      setError((e as Error).message);
    }
  }

  return (
    <section className={s.tarjetaAbierta} aria-labelledby="lista-abierta">
      <header className={s.abiertaEncabezado}>
        <h2 id="lista-abierta" className={s.tarjetaTitulo}>{lista.nombre}</h2>
        <span className={s.abiertaTipo}>
          {`${nombreTipoLista[lista.tipo]}. ${lista.visibilidad === "familiar" ? "De la familia: todos la ven y la editan." : "Personal: solo la ves tú."}`}
        </span>
      </header>
      {creada ? <Exito>Lista creada.</Exito> : null}

      <form ref={formulario} className={s.agregar} onSubmit={agregar} noValidate aria-label="Agregar a la lista">
        <AvisoError mensaje={error} />
        <div className={s.agregarRenglon}>
          <Campo etiqueta="Agregar a la lista" ocultarEtiqueta value={texto} onChange={(e) => setTexto(e.target.value)} error={errores.texto}
            maxLength={200} placeholder={`Agregar a ${lista.nombre}`} autoComplete="off" />
          <button type="submit" className={s.agregarBoton} aria-label="Agregar" disabled={agregando} aria-busy={agregando}>
            <Icono nombre="mas" tamano={22} />
          </button>
        </div>
        {conPrecio ? (
          <div className={s.renglon}>
            <Campo etiqueta="Precio (opcional)" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} error={errores.precio} placeholder="$0.00" />
            <Campo etiqueta="Cantidad (opcional)" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} error={errores.cantidad} placeholder="1" />
          </div>
        ) : null}
      </form>

      {compraRegistrada ? (
        <p className={s.compraRegistrada} role="status">
          {AVISO_COMPRA_REGISTRADA}. <Link href={`/finanzas/${compraRegistrada}`}>Ver gasto</Link>
        </p>
      ) : null}

      {articulos.length === 0 ? (
        <p className={s.vacia}>Esta lista está vacía. Escribe arriba lo primero que quieras agregar.</p>
      ) : (
        <ul className={s.articulos} aria-label={`Artículos de ${lista.nombre}`}>
          {articulos.map((a) => (
            <FilaArticulo key={a.id} articulo={a} conPrecio={conPrecio} personas={personas}
              alMarcar={(h) => void marcar(a, h)}
              alGuardar={async (c) => {
                const guardado = await editarArticulo(supabase(), a.id, c);
                setArticulos((prev) => (prev ? conArticulo(prev, guardado) : prev));
              }}
              alBorrar={async () => {
                await borrarArticulo(supabase(), a.id);
                setArticulos((prev) => prev?.filter((x) => x.id !== a.id) ?? prev);
              }} />
          ))}
        </ul>
      )}

      {conPrecio ? (
        <div className={s.carrito}>
          <p className={s.carritoTexto} aria-live="polite">
            <span>En el carrito, {enCarrito === 1 ? "1 artículo" : `${enCarrito} artículos`}</span>
            <span className={s.totalCifra}>{formatear(dinero(total))}</span>
          </p>
          {compra ? <Link className={s.registrarCompra} href={`/listas/${lista.id}/gasto`}>Terminar compra</Link> : null}
        </div>
      ) : null}
      <p className={s.ayudaLista}>
        {conPrecio ? "Tacha lo que ya está en el carrito: el total sube solo. Al terminar, regístralo como gasto en un toque."
          : "Toca algo para tacharlo. Los demás lo ven al instante."}
      </p>

      <details className={s.opciones}>
        <summary>Cambiar o borrar la lista</summary>
        <div className={s.opcionesContenido}>
          <FormularioLista key={lista.id} textoBoton="Guardar cambios" cambiaVisibilidad={esDuenio}
            inicial={{ nombre: lista.nombre, tipo: lista.tipo, visibilidad: lista.visibilidad }}
            alGuardar={async (d) => {
              await actualizarLista(supabase(), lista.id, familiaId!, esDuenio ? d : { nombre: d.nombre, tipo: d.tipo });
              const l = await obtenerLista(supabase(), lista.id);
              if (l) setLista(l);
            }} />
          {!esDuenio && lista.visibilidad === "familiar" ? (
            <p className={estilos.ayuda}>Solo quien la creó puede volverla personal.</p>
          ) : null}
          <button type="button" className={estilos.peligro} onClick={async () => {
            if (!window.confirm(`¿Borrar la lista "${lista.nombre}" con todo lo que tiene?`)) return;
            try {
              await borrarLista(supabase(), lista.id);
              router.replace("/listas");
            } catch (e) {
              setError((e as Error).message);
            }
          }}>Borrar lista</button>
        </div>
      </details>
    </section>
  );
}
