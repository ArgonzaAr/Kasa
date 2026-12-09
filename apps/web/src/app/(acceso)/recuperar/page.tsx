"use client";
import { useState, type FormEvent } from "react";
import { mensajeErrorAcceso, validarCorreo } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, Exito, Pagina, estilos } from "@/componentes/Formulario";
import { supabase, urlDelSitio } from "@/lib/supabase";

/** Recuperar contraseña (RF-02): liga por correo que vence en 1 hora. */
export default function Recuperar() {
  const [correo, setCorreo] = useState("");
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [cargando, setCargando] = useState(false);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const e = validarCorreo(correo);
    setErrorCampo(e);
    if (e) return;
    setCargando(true);
    setError(null);
    const { error: err } = await supabase().auth.resetPasswordForEmail(correo.trim().toLowerCase(), {
      redirectTo: urlDelSitio("/nueva-contrasena"),
    });
    setCargando(false);
    if (err) return setError(mensajeErrorAcceso(err));
    setEnviado(true);
  }

  return (
    <Pagina titulo="Recupera tu contraseña" subtitulo="Te mandamos una liga para crear una nueva. La liga sirve por 1 hora.">
      <form onSubmit={enviar} noValidate className={estilos.campos}>
        <Campo etiqueta="Correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} error={errorCampo} autoComplete="email" />
        <AvisoError mensaje={error} />
        {enviado ? <Exito>Listo. Si hay una cuenta con ese correo, te llegará la liga en unos minutos.</Exito> : null}
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando}>{enviado ? "Enviar de nuevo" : "Enviar liga"}</Boton>
        </div>
      </form>
    </Pagina>
  );
}
