import { router } from "expo-router";
import { nombreRol } from "@kasa/compartido/dominio";
import { AVISO_PRONTO, textoPronto } from "@kasa/compartido/navegacion";
import { Pantalla } from "../../../componentes/Pantalla";
import { EstadoVacio } from "../../../componentes/Estados";
import { useFamilia } from "../../../datos/familia";

/** Inicio. El resumen del día llega en otra tarea; por ahora, la familia y un aviso. */
export default function Inicio() {
  const { familia } = useFamilia();
  if (!familia) return null;
  const { titulo, texto } = textoPronto("inicio");
  return (
    <Pantalla atras={false} enPestana titulo={familia.nombre} subtitulo={`Eres ${nombreRol[familia.rol]}.`}>
      <EstadoVacio icono="inicio" aviso={AVISO_PRONTO} titulo={titulo} texto={texto}
        accion={{ texto: "Ver mi familia", alPresionar: () => router.push("/familia") }} />
    </Pantalla>
  );
}
