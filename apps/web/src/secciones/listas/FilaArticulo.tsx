"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { cantidadATexto, leerPrecioYCantidad, precioATexto, TEXTO_EN_UN_GASTO, textoPrecio, validarArticulo } from "@kasa/compartido/dominio";
import type { Articulo, DatosArticulo, Persona } from "@kasa/compartido/datos";
import { coloresIntegrante } from "@kasa/compartido/tokens";
import { Boton, Campo, estilos } from "@/componentes/Formulario";
import s from "./listas.module.css";

/**
 * Artículo de una lista: casilla para marcarlo (se tacha y dice quién lo marcó, RF-20),
 * precio en Compras y Editar para cambiar el texto o borrarlo.
 */
export function FilaArticulo({ articulo: a, conPrecio, personas, alMarcar, alGuardar, alBorrar }: {
  articulo: Articulo;
  conPrecio: boolean;
  personas: Map<string, Persona>;
  alMarcar: (hecho: boolean) => void;
  alGuardar: (cambios: Partial<DatosArticulo>) => Promise<void>;
  alBorrar: () => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(a.texto);
  const [precio, setPrecio] = useState(precioATexto(a.precioCentavos));
  const [cantidad, setCantidad] = useState(a.cantidad == null ? "" : cantidadATexto(a.cantidad));
  const [errores, setErrores] = useState<{ texto?: string | null; precio?: string; cantidad?: string; general?: string }>({});
  const [cargando, setCargando] = useState(false);

  const quien = a.hecho ? a.hechoPor : a.agregadoPor;
  const persona = quien ? personas.get(quien) : undefined;
  const nombre = persona?.nombre ?? (quien ? "alguien que ya no está" : null);
  const precioTexto = conPrecio ? textoPrecio(a) : null;
  // Ya se registró como gasto (SPEC 09): no se desmarca ni cambia de precio; lo impide la base.
  const ligado = a.gastoId !== null;
  const detalle = [precioTexto, a.hecho ? (nombre ? `Lo marcó ${nombre}` : null) : (nombre ? `Lo agregó ${nombre}` : null)]
    .filter(Boolean).join(". ");

  function abrir() {
    setTexto(a.texto);
    setPrecio(precioATexto(a.precioCentavos));
    setCantidad(a.cantidad == null ? "" : cantidadATexto(a.cantidad));
    setErrores({});
    setEditando(true);
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const errorTexto = validarArticulo(texto);
    let cambios: Partial<DatosArticulo> = { texto };
    if (conPrecio && !ligado) {
      const r = leerPrecioYCantidad(precio, cantidad);
      if ("error" in r) return setErrores({ texto: errorTexto, ...r.error });
      cambios = { ...cambios, ...r.valores };
    }
    if (errorTexto) return setErrores({ texto: errorTexto });
    await hacer(() => alGuardar(cambios));
  }

  async function hacer(accion: () => Promise<void>) {
    setCargando(true);
    try {
      await accion();
      setEditando(false);
    } catch (e) {
      setErrores({ general: (e as Error).message });
    } finally {
      setCargando(false);
    }
  }

  if (editando) {
    return (
      <li>
        <form className={s.edicion} onSubmit={guardar} noValidate aria-label={`Editar ${a.texto}`}>
          {errores.general ? <p className={estilos.aviso} role="alert">{errores.general}</p> : null}
          <Campo etiqueta="Artículo" value={texto} onChange={(e) => setTexto(e.target.value)} error={errores.texto} maxLength={200} autoFocus />
          {ligado ? <p className={estilos.ayuda}>Ya está en un gasto: su precio no cambia.</p> : null}
          {conPrecio && !ligado ? (
            <div className={s.renglon}>
              <Campo etiqueta="Precio" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} error={errores.precio} placeholder="$0.00" />
              <Campo etiqueta="Cantidad" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} error={errores.cantidad} placeholder="1" />
            </div>
          ) : null}
          <div className={s.botones}>
            <Boton type="submit" cargando={cargando}>Guardar</Boton>
            <Boton type="button" secundario onClick={() => setEditando(false)}>Cancelar</Boton>
          </div>
          <button type="button" className={estilos.peligro} disabled={cargando}
            onClick={() => { if (window.confirm(`¿Borrar "${a.texto}" de la lista?`)) void hacer(alBorrar); }}>Borrar artículo</button>
        </form>
      </li>
    );
  }

  return (
    <li className={`${s.articulo} ${a.hecho ? s.hecho : ""}`}>
      <label className={s.marca}>
        <input type="checkbox" className={s.casilla} checked={a.hecho} disabled={ligado} onChange={(e) => alMarcar(e.target.checked)} />
        <span className={s.cuerpo}>
          <span className={s.texto}>{a.texto}</span>
          {detalle ? <span className={s.detalle}>{detalle}</span> : null}
        </span>
      </label>
      {persona ? (
        <span className={s.quien} aria-hidden="true"
          style={{ background: persona.color ? coloresIntegrante[persona.color].hex : "var(--kasa-secundario)" }}>
          {(persona.nombre.trim()[0] ?? "?").toUpperCase()}
        </span>
      ) : null}
      {ligado ? (
        <Link className={s.enGasto} href={`/finanzas/${a.gastoId}`} aria-label={`${TEXTO_EN_UN_GASTO}: ver el gasto de ${a.texto}`}>{TEXTO_EN_UN_GASTO}</Link>
      ) : null}
      <button type="button" className={s.editar} aria-label={`Editar ${a.texto}`} onClick={abrir}>Editar</button>
    </li>
  );
}
