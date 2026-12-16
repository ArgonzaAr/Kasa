"use client";
import { nombreRol } from "@kasa/compartido/dominio";
import { AVISO_PRONTO, textoPronto } from "@kasa/compartido/navegacion";
import { Pagina } from "@/componentes/Formulario";
import { EstadoVacio } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";

/** Inicio. El resumen del día llega en otra tarea; por ahora, la familia y un aviso. */
export default function Inicio() {
  const { familia } = useCuenta();
  if (!familia) return null;
  const { titulo, texto } = textoPronto("inicio");
  return (
    <Pagina titulo={familia.nombre} subtitulo={`Eres ${nombreRol[familia.rol]}.`}>
      <EstadoVacio icono="inicio" aviso={AVISO_PRONTO} titulo={titulo} texto={texto}
        accion={{ texto: "Ver mi familia", href: "/familia" }} />
    </Pagina>
  );
}
