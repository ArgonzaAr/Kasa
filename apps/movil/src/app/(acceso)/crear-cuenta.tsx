import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { mensajeErrorAcceso, validarContrasena, validarCorreo, validarNombre } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError, Enlace } from "../../componentes/Pantalla";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { supabase } from "../../datos/supabase";
import { enlaceApp } from "../../datos/enlaces";

/** P02, crear cuenta (RF-01). Al terminar pide confirmar el correo. */
export default function CrearCuenta() {
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar() {
    const e = { nombre: validarNombre(nombre), correo: validarCorreo(correo), contrasena: validarContrasena(contrasena) };
    setErrores(e);
    if (e.nombre || e.correo || e.contrasena) return;
    setCargando(true);
    setError(null);
    const { error: err } = await supabase.auth.signUp({
      email: correo.trim().toLowerCase(),
      password: contrasena,
      options: { data: { nombre: nombre.trim() }, emailRedirectTo: enlaceApp("/confirmado") },
    });
    setCargando(false);
    if (err) return setError(mensajeErrorAcceso(err));
    router.replace({ pathname: "/revisa-tu-correo", params: { correo: correo.trim().toLowerCase() } });
  }

  return (
    <Pantalla titulo="Crea tu cuenta" subtitulo="Con tu cuenta puedes crear tu familia o unirte a una.">
      <View style={{ gap: espacio.l }}>
        <Campo etiqueta="Tu nombre" value={nombre} onChangeText={setNombre} error={errores.nombre}
          autoComplete="name" textContentType="name" returnKeyType="next" />
        <Campo etiqueta="Correo" value={correo} onChangeText={setCorreo} error={errores.correo}
          autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
        <Campo etiqueta="Contraseña" value={contrasena} onChangeText={setContrasena} error={errores.contrasena}
          ayuda="Al menos 8 caracteres, con letras y números." secureTextEntry autoComplete="new-password"
          textContentType="newPassword" onSubmitEditing={enviar} />
      </View>
      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Crear cuenta" alPresionar={enviar} cargando={cargando} />
        <Enlace texto="Ya tengo cuenta" alPresionar={() => router.replace("/entrar")} />
      </View>
    </Pantalla>
  );
}
