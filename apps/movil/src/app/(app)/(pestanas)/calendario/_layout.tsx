import { Stack } from "expo-router";
import { useTema } from "../../../../tema";

/** Pila de la sección Calendario: sus pantallas internas se abren aquí y la barra inferior sigue visible. Carpeta solo de Calendario. */
export default function CalendarioLayout() {
  const { colores } = useTema();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }} />;
}
