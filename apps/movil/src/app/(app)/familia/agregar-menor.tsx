import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { espacio, type ColorIntegrante } from "@kasa/compartido/tokens";
import { normalizarUsuarioMenor, validarContrasena, validarNombre } from "@kasa/compartido/dominio";
import { gestionarMenor } from "@kasa/compartido/datos";
import { Pantalla, AvisoError } from "../../../componentes/Pantalla";
import { Campo } from "../../../componentes/Campo";
import { Boton } from "../../../componentes/Boton";
import { SelectorColor } from "../../../componentes/Opciones";
import { supabase } from "../../../datos/supabase";

/** Crear la cuenta de un Menor con usuario y contraseña (RF-08, ADR-003). */
export default function AgregarMenor() {
  const [nombre, setNombre] = useState("");
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [color, setColor] = useState<ColorIntegrante | null>(null);
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function crear() {
    const u = normalizarUsuarioMenor(usuario);
    const e = {
      nombre: validarNombre(nombre),
      usuario: u ? null : "De 3 a 30 letras sin acentos, números, punto o guion bajo.",
      contrasena: validarContrasena(contrasena),
    };
    setErrores(e);
    if (e.nombre || e.usuario || e.contrasena) return;
    setCargando(true);
    setError(null);
    try {
      await gestionarMenor(supabase, { accion: "crear", nombre: nombre.trim(), usuario: u!, contrasena, color: color ?? undefined });
      router.back();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pantalla titulo="Agregar a un Menor" subtitulo="Entrará con este usuario y contraseña. Verá listas, calendario, notas y solo su dinero.">
      <View style={{ gap: espacio.l }}>
        <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} autoCapitalize="words" />
        <Campo etiqueta="Usuario" value={usuario} onChangeText={(t) => setUsuario(t.toLowerCase())} error={errores.usuario}
          ayuda="Por ejemplo, sofia.r" autoCapitalize="none" autoCorrect={false} />
        <Campo etiqueta="Contraseña" value={contrasena} onChangeText={setContrasena} error={errores.contrasena}
          ayuda="Al menos 8 caracteres, con letras y números." secureTextEntry autoComplete="off" />
        <SelectorColor valor={color} alCambiar={setColor} />
      </View>
      <AvisoError mensaje={error} />
      <Boton texto="Crear cuenta" alPresionar={crear} cargando={cargando} />
    </Pantalla>
  );
}
