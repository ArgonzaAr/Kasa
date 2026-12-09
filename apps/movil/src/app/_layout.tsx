import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  FamiljenGrotesk_400Regular,
  FamiljenGrotesk_500Medium,
  FamiljenGrotesk_600SemiBold,
  FamiljenGrotesk_700Bold,
} from "@expo-google-fonts/familjen-grotesk";
import { ProveedorTema, useTema } from "../tema";
import { ProveedorSesion } from "../datos/sesion";
import { ProveedorFamilia } from "../datos/familia";

function Navegacion() {
  const { modo, colores } = useTema();
  return (
    <>
      <StatusBar style={modo === "oscuro" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colores.fondo } }} />
    </>
  );
}

export default function RaizLayout() {
  const [cargadas] = useFonts({
    FamiljenGrotesk_400Regular,
    FamiljenGrotesk_500Medium,
    FamiljenGrotesk_600SemiBold,
    FamiljenGrotesk_700Bold,
  });
  if (!cargadas) return null;
  return (
    <ProveedorTema>
      <ProveedorSesion>
        <ProveedorFamilia>
          <Navegacion />
        </ProveedorFamilia>
      </ProveedorSesion>
    </ProveedorTema>
  );
}
