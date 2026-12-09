import { useState } from "react";
import { Text } from "react-native";
import { Redirect, router } from "expo-router";
import { Pantalla } from "../componentes/Pantalla";
import { Boton } from "../componentes/Boton";
import { supabase } from "../datos/supabase";
import { useSesion } from "../datos/sesion";
import { useTema, familia } from "../tema";

/**
 * Pantalla temporal después de entrar. En el hito 3 lleva a crear familia o
 * unirse con código, y luego a la barra de pestañas.
 */
export default function Inicio() {
  const { sesion, cargando } = useSesion();
  const { colores } = useTema();
  const [saliendo, setSaliendo] = useState(false);
  if (!cargando && !sesion) return <Redirect href="/" />;
  const nombre = (sesion?.user.user_metadata?.nombre as string | undefined) ?? "";

  async function salir() {
    setSaliendo(true);
    await supabase.auth.signOut();
    router.replace("/");
  }

  return (
    <Pantalla atras={false} titulo={nombre ? `Hola, ${nombre}` : "Hola"} subtitulo="Ya entraste a Kasa.">
      <Text style={{ fontFamily: familia.normal, fontSize: 16, color: colores.secundario }}>
        Pronto aquí podrás crear tu familia o unirte con un código.
      </Text>
      <Boton texto="Cerrar sesión" variante="secundario" alPresionar={salir} cargando={saliendo} />
    </Pantalla>
  );
}
