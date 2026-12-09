"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pagina, estilos } from "@/componentes/Formulario";
import { useCuenta } from "@/lib/cuenta";

/** Sin familia todavía: crear una o unirse con código (RF-04, RF-06). */
export default function Empezar() {
  const router = useRouter();
  const { sesion, familia, cargando } = useCuenta();
  useEffect(() => {
    if (cargando) return;
    if (!sesion) router.replace("/entrar");
    else if (familia) router.replace("/inicio");
  }, [cargando, sesion, familia, router]);
  if (cargando || !sesion || familia) return null;
  const nombre = (sesion.user.user_metadata?.nombre as string | undefined) ?? "";
  return (
    <Pagina titulo={nombre ? `Hola, ${nombre}` : "Hola"}
      subtitulo="Para empezar, crea tu familia o únete a la de alguien con el código que te compartieron.">
      <div className={estilos.acciones}>
        <Link className={estilos.boton} style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} href="/crear-familia">Crear mi familia</Link>
        <Link className={estilos.secundario} style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} href="/unirme">Tengo un código</Link>
      </div>
    </Pagina>
  );
}
