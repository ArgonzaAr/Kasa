import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { validarContrasena } from "@kasa/compartido/dominio";
import { gestionarMenor } from "@kasa/compartido/datos";
import { Pantalla, AvisoError } from "../../../componentes/Pantalla";
import { Campo } from "../../../componentes/Campo";
import { Boton } from "../../../componentes/Boton";
import { supabase } from "../../../datos/supabase";

/** El Administrador le pone una contraseña nueva al Menor (supuesto T3). */
export default function ContrasenaMenor() {
  const { id, nombre } = useLocalSearchParams<{ id: string; nombre: string }>();
  const [contrasena, setContrasena] = useState("");
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function guardar() {
    const e = validarContrasena(contrasena);
    setErrorCampo(e);
    if (e) return;
    setCargando(true);
    try {
      await gestionarMenor(supabase, { accion: "cambiar_contrasena", menorId: id, contrasena });
      router.back();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pantalla titulo={`Contraseña de ${nombre}`} subtitulo="Pónsela tú y díselo en persona.">
      <Campo etiqueta="Contraseña nueva" value={contrasena} onChangeText={setContrasena} error={errorCampo}
        ayuda="Al menos 8 caracteres, con letras y números." secureTextEntry autoComplete="off" />
      <AvisoError mensaje={error} />
      <Boton texto="Guardar" alPresionar={guardar} cargando={cargando} />
    </Pantalla>
  );
}
