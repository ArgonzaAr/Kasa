import { useState } from "react";
import { Text, View } from "react-native";
import { espacio } from "@kasa/compartido/tokens";
import { mensajeErrorAcceso, validarCorreo } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError } from "../../componentes/Pantalla";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { supabase } from "../../datos/supabase";
import { enlaceApp } from "../../datos/enlaces";
import { useTema, familia } from "../../tema";

/** Recuperar contraseña (RF-02): liga por correo que vence en 1 hora. */
export default function Recuperar() {
  const { colores } = useTema();
  const [correo, setCorreo] = useState("");
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [cargando, setCargando] = useState(false);

  async function enviar() {
    const e = validarCorreo(correo);
    setErrorCampo(e);
    if (e) return;
    setCargando(true);
    setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(correo.trim().toLowerCase(), {
      redirectTo: enlaceApp("/nueva-contrasena"),
    });
    setCargando(false);
    if (err) return setError(mensajeErrorAcceso(err));
    setEnviado(true);
  }

  return (
    <Pantalla titulo="Recupera tu contraseña"
      subtitulo="Te mandamos una liga para crear una nueva. La liga sirve por 1 hora.">
      <Campo etiqueta="Correo" value={correo} onChangeText={setCorreo} error={errorCampo}
        autoCapitalize="none" autoComplete="email" keyboardType="email-address" onSubmitEditing={enviar} />
      <AvisoError mensaje={error} />
      {enviado ? (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: familia.medio, fontSize: 16, color: colores.marcaTexto }}>
          Listo. Si hay una cuenta con ese correo, te llegará la liga en unos minutos.
        </Text>
      ) : null}
      <View style={{ gap: espacio.s }}>
        <Boton texto={enviado ? "Enviar de nuevo" : "Enviar liga"} alPresionar={enviar} cargando={cargando} />
      </View>
    </Pantalla>
  );
}
