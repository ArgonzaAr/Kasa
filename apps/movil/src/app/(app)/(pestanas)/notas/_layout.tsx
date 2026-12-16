import { Stack } from "expo-router";
import { useTema } from "../../../../tema";

/** Pila de la sección Notas: sus pantallas internas se abren aquí y la barra inferior sigue visible. Carpeta solo de Notas. */
export default function NotasLayout() {
  const { colores } = useTema();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }} />;
}
