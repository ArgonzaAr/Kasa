import { useLocalSearchParams } from "expo-router";
import { PantallaListas } from "../../../../../secciones/listas/PantallaListas";

/** Una lista (desde Inicio o al crearla): la pantalla de Listas con esa pestaña elegida (SPEC 18). */
export default function VerLista() {
  const { id, creada } = useLocalSearchParams<{ id: string; creada?: string }>();
  return <PantallaListas key={id} inicial={id} creada={creada === "1"} atras />;
}
