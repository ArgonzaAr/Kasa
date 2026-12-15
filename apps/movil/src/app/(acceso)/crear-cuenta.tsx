import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { MENSAJE_CUENTA_EXISTENTE, registrarCuenta, validarContrasena, validarCorreo, validarNombre } from "@kasa/compartido/dominio";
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
  const [yaExiste, setYaExiste] = useState(false);
  const [cargando, setCargando] = useState(false);

  async function enviar() {
    const e = { nombre: validarNombre(nombre), correo: validarCorreo(correo), contrasena: validarContrasena(contrasena) };
    setErrores(e);
    if (e.nombre || e.correo || e.contrasena) return;
    setCargando(true);
    setError(null);
    setYaExiste(false);
    const limpio = correo.trim().toLowerCase();
    const r = await registrarCuenta(() =>
      supabase.auth.signUp({
        email: limpio,
        password: contrasena,
        options: { data: { nombre: nombre.trim() }, emailRedirectTo: enlaceApp("/confirmado") },
      }),
    );
    setCargando(false);
    if (r.tipo === "error") return setError(r.mensaje);
    if (r.tipo === "existe") return setYaExiste(true);
    router.replace({ pathname: "/revisa-tu-correo", params: { correo: limpio } });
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
      <AvisoError mensaje={error ?? (yaExiste ? MENSAJE_CUENTA_EXISTENTE : null)} />
      {yaExiste && (
        <View style={{ gap: espacio.s }}>
          <Enlace texto="Iniciar sesión" alPresionar={() => router.replace("/entrar")} />
          <Enlace texto="Recuperar contraseña" alPresionar={() => router.push("/recuperar")} />
        </View>
      )}
      <View style={{ gap: espacio.s }}>
        <Boton texto="Crear cuenta" alPresionar={enviar} cargando={cargando} />
        {!yaExiste && <Enlace texto="Ya tengo cuenta" alPresionar={() => router.replace("/entrar")} />}
      </View>
    </Pantalla>
  );
}
