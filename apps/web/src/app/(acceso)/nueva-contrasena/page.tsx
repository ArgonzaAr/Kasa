"use client";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { mensajeErrorAcceso, validarContrasena } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";

function Contenido() {
  const router = useRouter();
  const code = useSearchParams().get("code");
  const [listo, setListo] = useState(false);
  const [contrasena, setContrasena] = useState("");
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(code ? null : "La liga no es válida. Pide una nueva.");
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (!code) return;
    supabase().auth.exchangeCodeForSession(code).then(({ error: err }) => {
      if (err) setError(mensajeErrorAcceso(err));
      else setListo(true);
    });
  }, [code]);

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const e = validarContrasena(contrasena);
    setErrorCampo(e);
    if (e) return;
    setCargando(true);
    const { error: err } = await supabase().auth.updateUser({ password: contrasena });
    setCargando(false);
    if (err) return setError(mensajeErrorAcceso(err));
    router.replace("/inicio");
  }

  return (
    <Pagina titulo="Nueva contraseña">
      <form onSubmit={guardar} noValidate className={estilos.campos}>
        <Campo etiqueta="Contraseña nueva" type="password" value={contrasena} onChange={(e) => setContrasena(e.target.value)}
          error={errorCampo} ayuda="Al menos 8 caracteres, con letras y números." autoComplete="new-password" disabled={!listo} />
        <AvisoError mensaje={error} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando} disabled={!listo}>Guardar y entrar</Boton>
        </div>
      </form>
    </Pagina>
  );
}

/** Llega desde la liga de recuperación (/nueva-contrasena?code=...). */
export default function NuevaContrasena() {
  return <Suspense><Contenido /></Suspense>;
}
