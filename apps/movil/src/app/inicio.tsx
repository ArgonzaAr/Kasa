import { useState } from "react";
import { Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { nombreRol, esAdmin } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError } from "../componentes/Pantalla";
import { Boton } from "../componentes/Boton";
import { Fila } from "../componentes/Opciones";
import { supabase } from "../datos/supabase";
import { useSesion } from "../datos/sesion";
import { useFamilia } from "../datos/familia";
import { useTema, familia as fuente } from "../tema";

/**
 * Inicio provisional de la Fase 2. En la Fase 3 se convierte en el resumen del
 * día con la barra inferior (Inicio, Calendario, Listas, +, Notas, Finanzas, Perfil).
 */
export default function Inicio() {
  const { sesion, cargando: cargandoSesion } = useSesion();
  const { familia, cargando, error, recargar } = useFamilia();
  const { colores } = useTema();
  const [saliendo, setSaliendo] = useState(false);
  if (!cargandoSesion && !sesion) return <Redirect href="/" />;
  if (!cargando && !error && !familia) return <Redirect href="/empezar" />;
  if (!familia) return <Pantalla atras={false} titulo="Cargando…"><AvisoError mensaje={error} />{error ? <Boton texto="Reintentar" alPresionar={recargar} /> : null}</Pantalla>;

  async function salir() {
    setSaliendo(true);
    await supabase.auth.signOut();
    router.replace("/");
  }

  return (
    <Pantalla atras={false} titulo={familia.nombre} subtitulo={`Eres ${nombreRol[familia.rol]}.`}>
      <View style={{ gap: espacio.s }}>
        <Fila titulo="Mi familia" detalle="Integrantes y roles" alPresionar={() => router.push("/familia")} />
        {esAdmin(familia.rol) ? (
          <Fila titulo="Invitar" detalle="Comparte un código de 24 horas" alPresionar={() => router.push("/familia/invitar")} />
        ) : null}
        <Fila titulo="Editar mi perfil" detalle="Nombre, foto, color y cumpleaños" alPresionar={() => router.push("/perfil")} />
      </View>
      <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>
        Calendario, listas, notas y finanzas llegan en las siguientes fases.
      </Text>
      <Boton texto="Cerrar sesión" variante="secundario" alPresionar={salir} cargando={saliendo} />
    </Pantalla>
  );
}
