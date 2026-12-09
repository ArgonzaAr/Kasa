import { useState } from "react";
import { router } from "expo-router";
import { crearFamilia } from "@kasa/compartido/datos";
import { Pantalla, AvisoError } from "../componentes/Pantalla";
import { Campo } from "../componentes/Campo";
import { Boton } from "../componentes/Boton";
import { supabase } from "../datos/supabase";
import { useFamilia } from "../datos/familia";

/** Crear familia (RF-04). Quien la crea queda como Administrador. */
export default function CrearFamilia() {
  const { recargar } = useFamilia();
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function crear() {
    setCargando(true);
    setError(null);
    try {
      await crearFamilia(supabase, nombre);
      await recargar();
      router.replace("/inicio");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pantalla titulo="Crea tu familia" subtitulo="Ya vendrán listas para el súper, pendientes y películas. Después invitas a los demás.">
      <Campo etiqueta="Nombre de la familia" value={nombre} onChangeText={setNombre}
        placeholder="Familia Argonza Rangel" autoCapitalize="words" onSubmitEditing={crear} />
      <AvisoError mensaje={error} />
      <Boton texto="Crear familia" alPresionar={crear} cargando={cargando} deshabilitado={!nombre.trim()} />
    </Pantalla>
  );
}
