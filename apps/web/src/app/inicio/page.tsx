"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { esAdmin, nombreRol } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Pagina, estilos } from "@/componentes/Formulario";
import { Fila } from "@/componentes/Opciones";
import { supabase } from "@/lib/supabase";
import { useCuenta } from "@/lib/cuenta";

/** Inicio provisional de la Fase 2. En las siguientes fases se vuelve el resumen del día. */
export default function Inicio() {
  const router = useRouter();
  const { sesion, familia, cargando, error, recargar } = useCuenta();
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    if (cargando) return;
    if (!sesion) router.replace("/entrar");
    else if (!familia && !error) router.replace("/empezar");
  }, [cargando, sesion, familia, error, router]);

  if (error) return <Pagina titulo="No pudimos cargar tu familia"><AvisoError mensaje={error} /><Boton onClick={recargar}>Reintentar</Boton></Pagina>;
  if (!familia) return null;

  async function salir() {
    setSaliendo(true);
    await supabase().auth.signOut();
    router.replace("/");
  }

  return (
    <Pagina titulo={familia.nombre} subtitulo={`Eres ${nombreRol[familia.rol]}. Calendario, listas, notas y finanzas llegan en las siguientes fases.`}>
      <div className={estilos.lista}>
        <Fila titulo="Mi familia" detalle="Integrantes y roles" href="/familia" />
        {esAdmin(familia.rol) ? <Fila titulo="Invitar" detalle="Comparte un código de 24 horas" href="/familia/invitar" /> : null}
        <Fila titulo="Editar mi perfil" detalle="Nombre, foto, color y cumpleaños" href="/perfil" />
      </div>
      <div className={estilos.acciones}>
        <Boton secundario type="button" onClick={salir} cargando={saliendo}>Cerrar sesión</Boton>
      </div>
    </Pagina>
  );
}
