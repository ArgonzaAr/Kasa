"use client";
import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { aceptarInvitacion } from "@kasa/compartido/datos";
import { normalizarCodigo } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";
import { useCuenta } from "@/lib/cuenta";

function Contenido() {
  const router = useRouter();
  const { recargar } = useCuenta();
  const [codigo, setCodigo] = useState(useSearchParams().get("codigo") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function unirme(ev: FormEvent) {
    ev.preventDefault();
    const c = normalizarCodigo(codigo);
    if (!c) return setError("El código tiene 6 letras y números. Revisa que esté completo.");
    setCargando(true);
    setError(null);
    try {
      await aceptarInvitacion(supabase(), c);
      await recargar();
      router.replace("/inicio");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pagina titulo="Únete a tu familia" subtitulo="Escribe el código que te compartieron. Sirve 24 horas y para una sola persona.">
      <form onSubmit={unirme} className={estilos.campos}>
        <Campo etiqueta="Código" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="K7M4QX"
          autoCapitalize="characters" autoComplete="off" maxLength={7} />
        <AvisoError mensaje={error} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando}>Unirme</Boton>
        </div>
      </form>
    </Pagina>
  );
}

/** Unirse con el código (RF-06). Un código vencido o usado dice por qué (P07). */
export default function Unirme() {
  return <Suspense><Contenido /></Suspense>;
}
