import { Stack } from "expo-router";
import { useTema } from "../../../../tema";

/** Pila de la sección Listas: sus pantallas internas se abren aquí y la barra inferior sigue visible. Carpeta solo de Listas. */
export default function ListasLayout() {
  const { colores } = useTema();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }} />;
}
