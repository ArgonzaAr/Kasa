"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { mensajeErrorAcceso } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Exito, Pagina, estilos } from "@/componentes/Formulario";
import { supabase, urlDelSitio } from "@/lib/supabase";

function Contenido() {
  const correo = useSearchParams().get("correo");
  const [aviso, setAviso] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function reenviar() {
    if (!correo) return;
    setCargando(true);
    setError(null);
    const { error: err } = await supabase().auth.resend({
      type: "signup", email: correo, options: { emailRedirectTo: urlDelSitio("/confirmado") },
    });
    setCargando(false);
    if (err) setError(mensajeErrorAcceso(err));
    else setAviso(true);
  }

  return (
    <Pagina titulo="Revisa tu correo"
      subtitulo={`Te enviamos una liga a ${correo ?? "tu correo"}. Tócala para confirmar tu cuenta.`}>
      {aviso ? <Exito>Te enviamos otro correo.</Exito> : null}
      <AvisoError mensaje={error} />
      <div className={estilos.acciones}>
        <Link className={estilos.enlace} href="/entrar">Ya la confirmé, entrar</Link>
        <Boton secundario type="button" onClick={reenviar} cargando={cargando}>Reenviar correo</Boton>
      </div>
    </Pagina>
  );
}

/** Después de crear cuenta: confirmar el correo (RF-01). */
export default function RevisaTuCorreo() {
  return <Suspense><Contenido /></Suspense>;
}
