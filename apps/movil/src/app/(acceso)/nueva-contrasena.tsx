import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { mensajeErrorAcceso, validarContrasena } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError } from "../../componentes/Pantalla";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { supabase } from "../../datos/supabase";

/** Llega desde la liga de recuperación (kasa://nueva-contrasena?code=...). */
export default function NuevaContrasena() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [listo, setListo] = useState(false);
  const [contrasena, setContrasena] = useState("");
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (!code) return setError("La liga no es válida. Pide una nueva.");
    supabase.auth.exchangeCodeForSession(code).then(({ error: err }) => {
      if (err) setError(mensajeErrorAcceso(err));
      else setListo(true);
    });
  }, [code]);

  async function guardar() {
    const e = validarContrasena(contrasena);
    setErrorCampo(e);
    if (e) return;
    setCargando(true);
    const { error: err } = await supabase.auth.updateUser({ password: contrasena });
    setCargando(false);
    if (err) return setError(mensajeErrorAcceso(err));
    router.replace("/inicio");
  }

  return (
    <Pantalla titulo="Nueva contraseña" atras={false}>
      <Campo etiqueta="Contraseña nueva" value={contrasena} onChangeText={setContrasena} error={errorCampo}
        ayuda="Al menos 8 caracteres, con letras y números." secureTextEntry autoComplete="new-password"
        editable={listo} onSubmitEditing={guardar} />
      <AvisoError mensaje={error} />
      <Boton texto="Guardar y entrar" alPresionar={guardar} cargando={cargando} deshabilitado={!listo} />
    </Pantalla>
  );
}
