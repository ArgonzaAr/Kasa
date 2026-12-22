"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Nota, Visibilidad } from "@kasa/compartido/dominio";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { Segmentado } from "@/componentes/Opciones";
import { useCuenta } from "@/lib/cuenta";
import { tomarAviso, useNombres, useNotas } from "./datos";
import { TarjetaNota } from "./TarjetaNota";
import n from "./notas.module.css";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";

type Filtro = "todas" | Visibilidad;

/** Notas (RF de Notas): fijadas arriba, Familiar o Personal a la vista, en vivo. */
export function ListaNotas() {
  const { sesion, familia } = useCuenta();
  const yo = sesion?.user.id;
  const { notas, error, recargar } = useNotas();
  const nombres = useNombres(familia?.id);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [aviso, setAviso] = useState<string | null>(null);

  // Aviso temporal al volver de guardar o borrar.
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  const visibles = (notas ?? []).filter((x) => filtro === "todas" || x.visibilidad === filtro);
  const fijadas = visibles.filter((x) => x.fijada);
  const demas = visibles.filter((x) => !x.fijada);
  const grupo = (titulo: string, lista: Nota[]) => lista.length ? (
    <section className={n.grupo} aria-label={titulo}>
      <h2 className={n.grupoTitulo}>{titulo}</h2>
      <ul className={n.tarjetas}>
        {lista.map((x) => <TarjetaNota key={x.id} nota={x} yo={yo} nombres={nombres} />)}
      </ul>
    </section>
  ) : null;

  return (
    <div className={n.columna}>
      <EncabezadoPagina titulo="Notas">
        <Link className={n.nueva} href="/notas/nueva">+ Nueva nota</Link>
      </EncabezadoPagina>
      <div role="status" aria-live="polite">{aviso ? <p className={n.avisoTemporal}>{aviso}</p> : null}</div>
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      {notas === null ? (error ? null : <Esqueleto etiqueta="Cargando notas" />) : notas.length === 0 ? (
        <EstadoVacio icono="notas" titulo="Todavía no hay notas"
          texto="Deja un aviso para la familia o algo que solo tú necesites recordar."
          accion={{ texto: "Escribir una nota", href: "/notas/nueva" }} />
      ) : (
        <>
          <Segmentado<Filtro> etiqueta="Qué notas ver" valor={filtro} alCambiar={setFiltro}
            opciones={[{ valor: "todas", texto: "Todas" }, { valor: "familiar", texto: "Familiares" }, { valor: "personal", texto: "Personales" }]} />
          {visibles.length === 0 ? (
            <p className={n.ayuda}>{filtro === "personal" ? "No tienes notas personales." : "No hay notas familiares."}</p>
          ) : null}
          {grupo("Fijadas", fijadas)}
          {grupo(fijadas.length ? "Las demás" : "Todas las notas", demas)}
        </>
      )}
    </div>
  );
}
