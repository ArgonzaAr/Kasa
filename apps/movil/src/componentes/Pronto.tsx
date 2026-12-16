import { AVISO_PRONTO, SECCIONES, textoPronto, type ClaveSeccion } from "@kasa/compartido/navegacion";
import { Pantalla } from "./Pantalla";
import { EstadoVacio } from "./Estados";
import { useFamilia } from "../datos/familia";

/** Sección que todavía no se construye: su título y un estado vacío que avisa que llega pronto. */
export function Pronto({ seccion }: { seccion: Exclude<ClaveSeccion, "inicio" | "perfil"> }) {
  const { familia } = useFamilia();
  const s = SECCIONES.find((x) => x.clave === seccion)!;
  const { titulo, texto } = textoPronto(seccion, familia?.rol);
  return (
    <Pantalla titulo={s.nombre} atras={false} enPestana>
      <EstadoVacio icono={s.icono} aviso={AVISO_PRONTO} titulo={titulo} texto={texto} />
    </Pantalla>
  );
}
