"use client";
import { AVISO_PRONTO, SECCIONES, textoPronto, type ClaveSeccion } from "@kasa/compartido/navegacion";
import { useCuenta } from "@/lib/cuenta";
import { Pagina } from "./Formulario";
import { EstadoVacio } from "./Estados";

/** Sección que todavía no se construye: su título y un estado vacío que avisa que llega pronto. */
export function Pronto({ seccion }: { seccion: Exclude<ClaveSeccion, "inicio" | "perfil"> }) {
  const { familia } = useCuenta();
  const s = SECCIONES.find((x) => x.clave === seccion)!;
  const { titulo, texto } = textoPronto(seccion, familia?.rol);
  return (
    <Pagina titulo={s.nombre}>
      <EstadoVacio icono={s.icono} aviso={AVISO_PRONTO} titulo={titulo} texto={texto} />
    </Pagina>
  );
}
