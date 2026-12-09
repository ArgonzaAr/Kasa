"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { crearFamilia } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";
import { useCuenta } from "@/lib/cuenta";

/** Crear familia (RF-04). Quien la crea queda como Administrador. */
export default function CrearFamilia() {
  const router = useRouter();
  const { recargar } = useCuenta();
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function crear(ev: FormEvent) {
    ev.preventDefault();
    setCargando(true);
    setError(null);
    try {
      await crearFamilia(supabase(), nombre);
      await recargar();
      router.replace("/inicio");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pagina titulo="Crea tu familia" subtitulo="Ya vendrán listas para el súper, pendientes y películas. Después invitas a los demás.">
      <form onSubmit={crear} className={estilos.campos}>
        <Campo etiqueta="Nombre de la familia" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Familia Argonza Rangel" />
        <AvisoError mensaje={error} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando} disabled={!nombre.trim()}>Crear familia</Boton>
        </div>
      </form>
    </Pagina>
  );
}
