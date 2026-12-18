import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { nombreRol, permisos } from "@kasa/compartido/dominio";
import { Pantalla } from "../../../componentes/Pantalla";
import { Boton } from "../../../componentes/Boton";
import { Fila } from "../../../componentes/Opciones";
import { supabase } from "../../../datos/supabase";
import { useFamilia } from "../../../datos/familia";
import { olvidarEsteTelefono } from "../../../datos/push";

/** Perfil (especificación, sección 2): agrupa lo de la cuenta y la familia. Invitar solo para quien puede. */
export default function Perfil() {
  const { familia } = useFamilia();
  const [saliendo, setSaliendo] = useState(false);
  if (!familia) return null;

  async function salir() {
    setSaliendo(true);
    // Antes de salir, mientras todavía hay sesión: este teléfono deja de recibir sus avisos.
    await olvidarEsteTelefono();
    await supabase.auth.signOut();
    router.replace("/");
  }

  return (
    <Pantalla atras={false} enPestana titulo="Perfil" subtitulo={`${familia.nombre}. Eres ${nombreRol[familia.rol]}.`}>
      <View style={{ gap: espacio.s }}>
        <Fila titulo="Editar mi perfil" detalle="Nombre, foto, color y cumpleaños" alPresionar={() => router.push("/perfil/editar")} />
        <Fila titulo="Mi familia" detalle="Integrantes y roles" alPresionar={() => router.push("/familia")} />
        <Fila titulo="Avisos" detalle="Qué te avisamos y lo más reciente" alPresionar={() => router.push("/perfil/avisos")} />
        {permisos(familia.rol).invitar ? (
          <Fila titulo="Invitar" detalle="Comparte un código de 24 horas" alPresionar={() => router.push("/familia/invitar")} />
        ) : null}
      </View>
      <Boton texto="Cerrar sesión" variante="secundario" alPresionar={salir} cargando={saliendo} />
    </Pantalla>
  );
}
