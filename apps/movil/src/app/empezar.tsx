import { View } from "react-native";
import { Redirect, router } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { Pantalla } from "../componentes/Pantalla";
import { Boton } from "../componentes/Boton";
import { useFamilia } from "../datos/familia";
import { useSesion } from "../datos/sesion";

/** Sin familia todavía: crear una o unirse con código (RF-04, RF-06). */
export default function Empezar() {
  const { sesion } = useSesion();
  const { familia, cargando } = useFamilia();
  if (!sesion) return <Redirect href="/" />;
  if (!cargando && familia) return <Redirect href="/inicio" />;
  const nombre = (sesion.user.user_metadata?.nombre as string | undefined) ?? "";
  return (
    <Pantalla atras={false} titulo={nombre ? `Hola, ${nombre}` : "Hola"}
      subtitulo="Para empezar, crea tu familia o únete a la de alguien con el código que te compartieron.">
      <View style={{ gap: espacio.m }}>
        <Boton texto="Crear mi familia" alPresionar={() => router.push("/crear-familia")} />
        <Boton texto="Tengo un código" variante="secundario" alPresionar={() => router.push("/unirme")} />
      </View>
    </Pantalla>
  );
}
