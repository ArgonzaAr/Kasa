"use client";
import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { validarContrasena } from "@kasa/compartido/dominio";
import { gestionarMenor } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";
import { useFamiliaRequerida } from "@/lib/cuenta";

function Contenido() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const nombre = params.get("nombre") ?? "";
  const { familia } = useFamiliaRequerida();
  const [contrasena, setContrasena] = useState("");
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  if (!familia) return null;

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const e = validarContrasena(contrasena);
    setErrorCampo(e);
    if (e) return;
    setCargando(true);
    try {
      await gestionarMenor(supabase(), { accion: "cambiar_contrasena", menorId: id, contrasena });
      router.push("/familia");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pagina titulo={`Contraseña de ${nombre}`} subtitulo="Pónsela tú y díselo en persona.">
      <form onSubmit={guardar} className={estilos.campos} noValidate>
        <Campo etiqueta="Contraseña nueva" type="password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} error={errorCampo}
          ayuda="Al menos 8 caracteres, con letras y números." autoComplete="new-password" />
        <AvisoError mensaje={error} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando}>Guardar</Boton>
        </div>
      </form>
    </Pagina>
  );
}

/** El Administrador le pone una contraseña nueva al Menor (supuesto T3). */
export default function ContrasenaMenor() {
  return <Suspense><Contenido /></Suspense>;
}
