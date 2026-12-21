import { Stack } from "expo-router";
import { useTema } from "../../../../tema";

/** Pila de la sección Finanzas: sus pantallas internas se abren aquí y la barra inferior sigue visible. Carpeta solo de Finanzas. */
export default function FinanzasLayout() {
  const { colores } = useTema();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }}>
      {/* Cambia en su lugar, como un control, no como una pantalla que entra (SPEC 13). */}
      <Stack.Screen name="personal/index" options={{ animation: "none" }} />
    </Stack>
  );
}
