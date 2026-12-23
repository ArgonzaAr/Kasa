import { Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSesion } from "../datos/sesion";
import { SafeAreaView } from "react-native-safe-area-context";
import { espacio } from "@kasa/compartido/tokens";
import { Logo } from "../componentes/Logo";
import { Boton } from "../componentes/Boton";
import { Enlace } from "../componentes/Pantalla";
import { useTema, familia } from "../tema";

/**
 * P01, portada (SPEC 21, prototipo): el logotipo grande, el lema y Crear mi familia (que empieza
 * por crear la cuenta) o Ya tengo cuenta. Si ya hay sesión, va directo a Inicio.
 */
export default function Portada() {
  const { colores } = useTema();
  const { sesion, cargando } = useSesion();
  if (cargando) return null;
  if (sesion) return <Redirect href="/inicio" />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: espacio.l }}>
        <Logo tamano={104} />
        <Text style={{ maxWidth: 300, fontFamily: familia.normal, fontSize: 21, lineHeight: 27, color: colores.tinta, textAlign: "center" }}>
          Lo de la casa, entre todos: la agenda, las listas, las notas y el dinero.
        </Text>
      </View>
      <View style={{ paddingHorizontal: espacio.xl, paddingBottom: espacio.xl, gap: espacio.m }}>
        <Boton texto="Crear mi familia" alPresionar={() => router.push("/crear-cuenta")} />
        <Enlace texto="Ya tengo cuenta" alPresionar={() => router.push("/entrar")} />
      </View>
    </SafeAreaView>
  );
}
