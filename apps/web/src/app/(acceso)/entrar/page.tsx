"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { correoParaEntrar, mensajeErrorAcceso } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";

/** P03 en web: iniciar sesión con correo o, para un Menor, con su usuario (RF-02, ADR-003). */
export default function Entrar() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (!usuario.trim() || !contrasena) return setError("Escribe tu correo o usuario y tu contraseña.");
    setCargando(true);
    setError(null);
    const { error: err } = await supabase().auth.signInWithPassword({ email: correoParaEntrar(usuario), password: contrasena });
    setCargando(false);
    if (err) return setError(mensajeErrorAcceso(err));
    router.replace("/inicio");
  }

  return (
    <Pagina titulo="Qué gusto verte" subtitulo="Entra con tu correo o con tu usuario si tu cuenta es de menor.">
      <form onSubmit={enviar} noValidate className={estilos.campos}>
        <Campo etiqueta="Correo o usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" />
        <Campo etiqueta="Contraseña" type="password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} autoComplete="current-password" />
        <AvisoError mensaje={error} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando}>Entrar</Boton>
          <Link className={estilos.enlace} href="/recuperar">Olvidé mi contraseña</Link>
          <Link className={estilos.enlace} href="/crear-cuenta">Crear una cuenta</Link>
        </div>
      </form>
    </Pagina>
  );
}
