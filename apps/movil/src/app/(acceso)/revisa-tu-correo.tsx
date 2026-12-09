import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { mensajeErrorAcceso } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError } from "../../componentes/Pantalla";
import { Boton } from "../../componentes/Boton";
import { supabase } from "../../datos/supabase";
import { enlaceApp } from "../../datos/enlaces";
import { useTema, familia } from "../../tema";

/** Después de crear cuenta: confirmar el correo antes de crear o unirse a una familia (RF-01). */
export default function RevisaTuCorreo() {
  const { correo } = useLocalSearchParams<{ correo?: string }>();
  const { colores } = useTema();
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function reenviar() {
    if (!correo) return;
    setCargando(true);
    setError(null);
    const { error: err } = await supabase.auth.resend({
      type: "signup",
      email: correo,
      options: { emailRedirectTo: enlaceApp("/confirmado") },
    });
    setCargando(false);
    if (err) setError(mensajeErrorAcceso(err));
    else setAviso("Te enviamos otro correo.");
  }

  return (
    <Pantalla titulo="Revisa tu correo" atras={false}
      subtitulo={`Te enviamos una liga a ${correo ?? "tu correo"}. Tócala desde este teléfono para confirmar tu cuenta.`}>
      {aviso ? <Text style={{ fontFamily: familia.medio, fontSize: 15, color: colores.marcaTexto }}>{aviso}</Text> : null}
      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.m }}>
        <Boton texto="Ya la confirmé, entrar" alPresionar={() => router.replace("/entrar")} />
        <Boton texto="Reenviar correo" variante="secundario" alPresionar={reenviar} cargando={cargando} />
      </View>
    </Pantalla>
  );
}
