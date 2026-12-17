"use client";
import { useState, type FormEvent } from "react";
import { TIPOS_LISTA, nombreTipoLista, validarNombreLista, type TipoLista, type Visibilidad } from "@kasa/compartido/dominio";
import type { DatosLista } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { Segmentado } from "@/componentes/Opciones";

/**
 * Nombre, tipo y quién la ve. Sirve para crear y para editar. `cambiaVisibilidad` es false
 * cuando quien edita no es el dueño: solo el dueño decide si es Familiar o Personal (RN-05).
 */
export function FormularioLista({ inicial, textoBoton, alGuardar, cambiaVisibilidad = true, children }:
  { inicial?: DatosLista; textoBoton: string; alGuardar: (d: DatosLista) => Promise<void>; cambiaVisibilidad?: boolean; children?: React.ReactNode }) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [tipo, setTipo] = useState<TipoLista>(inicial?.tipo ?? "compras");
  const [visibilidad, setVisibilidad] = useState<Visibilidad>(inicial?.visibilidad ?? "familiar");
  const [errorNombre, setErrorNombre] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const e = validarNombreLista(nombre);
    setErrorNombre(e);
    if (e) return;
    setCargando(true);
    setError(null);
    try {
      await alGuardar({ nombre, tipo, visibilidad });
    } catch (err) {
      // Lo escrito se queda para reintentar.
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={guardar} className={estilos.campos} noValidate>
      <AvisoError mensaje={error} />
      <Campo etiqueta="Nombre de la lista" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errorNombre}
        maxLength={60} placeholder="Por ejemplo, Súper de la semana" autoComplete="off" />
      <div className={estilos.campo}>
        <span className={estilos.etiqueta}>Tipo</span>
        <Segmentado etiqueta="Tipo" valor={tipo} alCambiar={setTipo}
          opciones={TIPOS_LISTA.map((t) => ({ valor: t, texto: nombreTipoLista[t] }))} />
        <span className={estilos.ayuda}>{tipo === "compras" ? "Cada artículo puede llevar precio y cantidad." : "Sin precios: solo lo que hace falta."}</span>
      </div>
      {cambiaVisibilidad ? (
        <div className={estilos.campo}>
          <span className={estilos.etiqueta}>¿Quién la ve?</span>
          <Segmentado etiqueta="¿Quién la ve?" valor={visibilidad} alCambiar={setVisibilidad}
            opciones={[{ valor: "familiar", texto: "La familia" }, { valor: "personal", texto: "Solo yo" }]} />
          <span className={estilos.ayuda}>
            {visibilidad === "familiar" ? "Toda la familia la ve y la puede editar." : "Nadie más la ve, ni el Administrador."}
          </span>
        </div>
      ) : null}
      <div className={estilos.acciones}>
        <Boton type="submit" cargando={cargando}>{textoBoton}</Boton>
        {children}
      </div>
    </form>
  );
}
