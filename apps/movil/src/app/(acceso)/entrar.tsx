import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { correoParaEntrar, mensajeErrorAcceso } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError, Enlace } from "../../componentes/Pantalla";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { supabase } from "../../datos/supabase";

/** P03, iniciar sesión (RF-02). Acepta correo o, para un Menor, su usuario (ADR-003). */
export default function Entrar() {
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar() {
    if (!usuario.trim() || !contrasena) return setError("Escribe tu correo o usuario y tu contraseña.");
    setCargando(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: correoParaEntrar(usuario), password: contrasena });
    setCargando(false);
    if (err) return setError(mensajeErrorAcceso(err));
    router.replace("/inicio");
  }

  return (
    <Pantalla titulo="Qué gusto verte" subtitulo="Entra con tu correo o con tu usuario si tu cuenta es de menor.">
      <View style={{ gap: espacio.l }}>
        <Campo etiqueta="Correo o usuario" value={usuario} onChangeText={setUsuario}
          autoCapitalize="none" autoComplete="username" keyboardType="email-address" textContentType="username" />
        <Campo etiqueta="Contraseña" value={contrasena} onChangeText={setContrasena}
          secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={enviar} />
      </View>
      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Entrar" alPresionar={enviar} cargando={cargando} />
        <Enlace texto="Olvidé mi contraseña" alPresionar={() => router.push("/recuperar")} />
        <Enlace texto="Crear una cuenta" alPresionar={() => router.replace("/crear-cuenta")} />
      </View>
    </Pantalla>
  );
}
