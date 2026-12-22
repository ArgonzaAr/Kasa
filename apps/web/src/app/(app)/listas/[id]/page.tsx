"use client";
import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Esqueleto } from "@/componentes/Estados";
import { ListaAbierta } from "@/secciones/listas/ListaAbierta";

function Contenido() {
  const { id } = useParams<{ id: string }>();
  const creada = useSearchParams().get("creada") === "1";
  // La key reinicia lo escrito y lo leído al cambiar de lista en Tus listas.
  return <ListaAbierta key={id} id={id} creada={creada} />;
}

/** Una lista, al lado de Tus listas (SPEC 18): agregar, marcar, editar y borrar artículos, en vivo para todos. */
export default function VerLista() {
  return (
    <Suspense fallback={<Esqueleto etiqueta="Cargando la lista" />}>
      <Contenido />
    </Suspense>
  );
}
