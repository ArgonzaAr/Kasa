"use client";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  actualizarLista, agregarArticulo, borrarArticulo, borrarLista, editarArticulo, escucharLista, listarArticulos, marcarArticulo,
  obtenerLista, ordenarArticulos, personasDeLaFamilia, type Articulo, type Lista, type Persona,
} from "@kasa/compartido/datos";
import {
  AVISO_COMPRA_REGISTRADA, compraPendiente, leerPrecioYCantidad, llevaPrecio, nombreTipoLista, puedeRegistrarCompra, totalTachados, validarArticulo,
} from "@kasa/compartido/dominio";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { AvisoError, Boton, Campo, Exito, Pagina, estilos } from "@/componentes/Formulario";
import { BannerError, EstadoVacio, Esqueleto } from "@/componentes/Estados";
import { supabase } from "@/lib/supabase";
import { useCuenta } from "@/lib/cuenta";
import { tomarCompraRegistrada } from "@/secciones/listas/compra";
import { FilaArticulo } from "@/secciones/listas/FilaArticulo";
import { FormularioLista } from "@/secciones/listas/FormularioLista";
import s from "@/secciones/listas/listas.module.css";

/** Pone o reemplaza un artículo y deja el orden de siempre (pendientes primero). */
const conArticulo = (lista: Articulo[], a: Articulo) => ordenarArticulos([...lista.filter((x) => x.id !== a.id), a]);

function Contenido() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const creada = useSearchParams().get("creada") === "1";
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
    return (
      <Pagina titulo="Lista">
        <BannerError mensaje={errorCarga} alReintentar={() => void cargar()} />
        <Link className={estilos.enlace} href="/listas">Volver a Listas</Link>
      </Pagina>
    );
  }
  if (lista === undefined || articulos === null) return <Pagina><Esqueleto etiqueta="Cargando la lista" /></Pagina>;
  if (lista === null || borrada) {
    return (
      <Pagina titulo="Lista">
        <EstadoVacio icono="listas" titulo="Esta lista ya no existe" texto="Alguien la borró o ya no la puedes ver."
          accion={{ texto: "Volver a Listas", href: "/listas" }} />
      </Pagina>
    );
  }

  const conPrecio = llevaPrecio(lista.tipo);
  const esDuenio = lista.duenioId === yo;
  const total = totalTachados(articulos);
  const compra = familia && puedeRegistrarCompra(familia.rol, lista) ? compraPendiente(articulos) : null;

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
    <Pagina titulo={lista.nombre}
      subtitulo={`${nombreTipoLista[lista.tipo]}. ${lista.visibilidad === "familiar" ? "De la familia: todos la ven y la editan." : "Personal: solo la ves tú."}`}>
      {creada ? <Exito>Lista creada.</Exito> : null}
      <Link className={estilos.enlace} style={{ justifyContent: "flex-start" }} href="/listas">‹ Listas</Link>

      <form ref={formulario} className={s.agregar} onSubmit={agregar} noValidate aria-label="Agregar a la lista">
        <AvisoError mensaje={error} />
        <Campo etiqueta="Agregar a la lista" value={texto} onChange={(e) => setTexto(e.target.value)} error={errores.texto}
          maxLength={200} placeholder={conPrecio ? "Por ejemplo, leche" : "Por ejemplo, sacar la basura"} autoComplete="off" />
        {conPrecio ? (
          <div className={s.renglon}>
            <Campo etiqueta="Precio (opcional)" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} error={errores.precio} placeholder="$0.00" />
            <Campo etiqueta="Cantidad (opcional)" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} error={errores.cantidad} placeholder="1" />
          </div>
        ) : null}
        <Boton type="submit" cargando={agregando}>Agregar</Boton>
      </form>

      {compraRegistrada ? (
        <p className={s.compraRegistrada} role="status">
          {AVISO_COMPRA_REGISTRADA}. <Link href={`/finanzas/${compraRegistrada}`}>Ver gasto</Link>
        </p>
      ) : null}
      {conPrecio ? (
        <p className={s.total} aria-live="polite">
          <span>Total de lo tachado</span>
          <span className={s.totalCifra}>{formatear(dinero(total))}</span>
        </p>
      ) : null}
      {compra ? <Link className={s.registrarCompra} href={`/listas/${lista.id}/gasto`}>Registrar como gasto</Link> : null}

      {articulos.length === 0 ? (
        <EstadoVacio icono="listas" titulo="La lista está vacía" texto="Agrega lo primero que haga falta."
          accion={{ texto: "Agregar algo", alPresionar: enfocar }} />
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
    </Pagina>
  );
}

/** Una lista: agregar, marcar (con quién lo marcó), editar y borrar artículos, en vivo para todos. */
export default function VerLista() {
  return (
    <Suspense fallback={<Pagina><Esqueleto etiqueta="Cargando la lista" /></Pagina>}>
      <Contenido />
    </Suspense>
  );
}
