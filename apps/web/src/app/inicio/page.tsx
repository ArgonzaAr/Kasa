"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { Boton, Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";

/** Pantalla temporal después de entrar. En el hito 3 lleva a crear familia o unirse. */
export default function Inicio() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    supabase().auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/entrar");
      else setUsuario(data.session.user);
    });
  }, [router]);

  if (!usuario) return null;
  const nombre = (usuario.user_metadata?.nombre as string | undefined) ?? "";

  async function salir() {
    setSaliendo(true);
    await supabase().auth.signOut();
    router.replace("/");
  }

  return (
    <Pagina titulo={nombre ? `Hola, ${nombre}` : "Hola"} subtitulo="Ya entraste a Kasa. Pronto aquí podrás crear tu familia o unirte con un código.">
      <div className={estilos.acciones}>
        <Boton secundario type="button" onClick={salir} cargando={saliendo}>Cerrar sesión</Boton>
      </div>
    </Pagina>
  );
}
