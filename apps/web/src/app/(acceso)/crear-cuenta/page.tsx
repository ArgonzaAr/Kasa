"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MENSAJE_CUENTA_EXISTENTE, registrarCuenta, validarContrasena, validarCorreo, validarNombre } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { supabase, urlDelSitio } from "@/lib/supabase";

/** P02 en web: crear cuenta (RF-01). */
export default function CrearCuenta() {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [yaExiste, setYaExiste] = useState(false);
  const [cargando, setCargando] = useState(false);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const e = { nombre: validarNombre(nombre), correo: validarCorreo(correo), contrasena: validarContrasena(contrasena) };
    setErrores(e);
    if (e.nombre || e.correo || e.contrasena) return;
    setCargando(true);
    setError(null);
    setYaExiste(false);
    const limpio = correo.trim().toLowerCase();
    const r = await registrarCuenta(() =>
      supabase().auth.signUp({
        email: limpio,
        password: contrasena,
        options: { data: { nombre: nombre.trim() }, emailRedirectTo: urlDelSitio("/confirmado") },
      }),
    );
    setCargando(false);
    if (r.tipo === "error") return setError(r.mensaje);
    if (r.tipo === "existe") return setYaExiste(true);
    router.replace(`/revisa-tu-correo?correo=${encodeURIComponent(limpio)}`);
  }

  return (
    <Pagina titulo="Crea tu cuenta" subtitulo="Con tu cuenta puedes crear tu familia o unirte a una.">
      <form onSubmit={enviar} noValidate className={estilos.campos}>
        <Campo etiqueta="Tu nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} autoComplete="name" />
        <Campo etiqueta="Correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} error={errores.correo} autoComplete="email" />
        <Campo etiqueta="Contraseña" type="password" value={contrasena} onChange={(e) => setContrasena(e.target.value)}
          error={errores.contrasena} ayuda="Al menos 8 caracteres, con letras y números." autoComplete="new-password" />
        <AvisoError mensaje={error ?? (yaExiste ? MENSAJE_CUENTA_EXISTENTE : null)} />
        {yaExiste && (
          <div className={estilos.acciones}>
            <Link className={estilos.enlace} href="/entrar">Iniciar sesión</Link>
            <Link className={estilos.enlace} href="/recuperar">Recuperar contraseña</Link>
          </div>
        )}
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando}>Crear cuenta</Boton>
          {!yaExiste && <Link className={estilos.enlace} href="/entrar">Ya tengo cuenta</Link>}
        </div>
      </form>
    </Pagina>
  );
}
