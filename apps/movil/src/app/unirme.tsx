import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { aceptarInvitacion } from "@kasa/compartido/datos";
import { normalizarCodigo } from "@kasa/compartido/dominio";
import { Pantalla, AvisoError } from "../componentes/Pantalla";
import { Campo } from "../componentes/Campo";
import { Boton } from "../componentes/Boton";
import { supabase } from "../datos/supabase";
import { useFamilia } from "../datos/familia";

/** Unirse con el código de 6 caracteres (RF-06). Un código vencido o usado dice por qué (P07). */
export default function Unirme() {
  const params = useLocalSearchParams<{ codigo?: string }>();
  const { recargar } = useFamilia();
  const [codigo, setCodigo] = useState(params.codigo ?? "");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function unirme() {
    const c = normalizarCodigo(codigo);
    if (!c) return setError("El código tiene 6 letras y números. Revisa que esté completo.");
    setCargando(true);
    setError(null);
    try {
      await aceptarInvitacion(supabase, c);
      await recargar();
      router.replace("/inicio");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pantalla titulo="Únete a tu familia" subtitulo="Escribe el código que te compartieron. Sirve 24 horas y para una sola persona.">
      <Campo etiqueta="Código" value={codigo} onChangeText={(t) => setCodigo(t.toUpperCase())} placeholder="K7M4QX"
        autoCapitalize="characters" autoCorrect={false} maxLength={7} onSubmitEditing={unirme} />
      <AvisoError mensaje={error} />
      <Boton texto="Unirme" alPresionar={unirme} cargando={cargando} />
    </Pantalla>
  );
}
