"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { mensajeErrorAcceso } from "@kasa/compartido/dominio";
import { AvisoError, Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";

function Contenido() {
  const code = useSearchParams().get("code");
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">(code ? "cargando" : "error");
  const [error, setError] = useState<string | null>(code ? null : "La liga no es válida. Entra con tu correo y contraseña.");

  useEffect(() => {
    if (!code) return;
    supabase().auth.exchangeCodeForSession(code).then(({ error: err }) => {
      if (err) {
        setEstado("error");
        setError(mensajeErrorAcceso(err));
      } else setEstado("listo");
    });
  }, [code]);

  return (
    <Pagina titulo={estado === "listo" ? "Correo confirmado" : estado === "cargando" ? "Confirmando tu correo" : "No pudimos confirmar"}
      subtitulo={estado === "listo" ? "Tu cuenta está lista. Ahora crea tu familia o únete a una." : undefined}>
      <AvisoError mensaje={error} />
      <div className={estilos.acciones}>
        {estado !== "cargando" ? (
          <Link className={estilos.enlace} href={estado === "listo" ? "/inicio" : "/entrar"}>
            {estado === "listo" ? "Continuar" : "Ir a entrar"}
          </Link>
        ) : null}
      </div>
    </Pagina>
  );
}

/** Llega desde la liga de confirmación de correo (/confirmado?code=...). */
export default function Confirmado() {
  return <Suspense><Contenido /></Suspense>;
}
