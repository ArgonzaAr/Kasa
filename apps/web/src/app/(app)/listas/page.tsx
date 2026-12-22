"use client";
import { EstadoVacio, Esqueleto } from "@/componentes/Estados";
import { ListaAbierta } from "@/secciones/listas/ListaAbierta";
import { useListasDelMarco } from "@/secciones/listas/MarcoListas";

/** Listas (RF-18, RF-19, SPEC 18): Tus listas al lado y, abierta, la primera. */
export default function Listas() {
  const listas = useListasDelMarco()?.listas;
  if (!listas) return <Esqueleto etiqueta="Cargando la lista" />;
  if (listas.length === 0) {
    return (
      <EstadoVacio icono="listas" titulo="Todavía no hay listas" texto="Crea una para las compras, las tareas o lo que haga falta."
        accion={{ texto: "Crear una lista", href: "/listas/nueva" }} />
    );
  }
  return <ListaAbierta key={listas[0].id} id={listas[0].id} />;
}
