import { Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useSesion } from "../datos/sesion";
import { SafeAreaView } from "react-native-safe-area-context";
import { espacio } from "@kasa/compartido/tokens";
import { Logo } from "../componentes/Logo";
import { Boton } from "../componentes/Boton";
import { useTema, familia } from "../tema";

/**
 * P01, portada. Minimalista y centrada (Fase 1). Si ya hay sesión, va directo a Inicio.
 */
export default function Portada() {
  const { colores } = useTema();
  const { sesion, cargando } = useSesion();
  if (cargando) return null;
  if (sesion) return <Redirect href="/inicio" />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: espacio.l }}>
        <Logo tamano={64} />
        <Text style={{ fontFamily: familia.normal, fontSize: 17, color: colores.secundario, textAlign: "center" }}>
          La casa en orden, entre todos.
        </Text>
      </View>
      <View style={{ paddingHorizontal: espacio.xl, paddingBottom: espacio.xl, gap: espacio.m }}>
        <Boton texto="Crear cuenta" alPresionar={() => router.push("/crear-cuenta")} />
        <Boton texto="Ya tengo cuenta" variante="secundario" alPresionar={() => router.push("/entrar")} />
      </View>
    </SafeAreaView>
  );
}
