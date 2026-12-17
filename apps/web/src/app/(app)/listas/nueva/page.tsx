"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { crearLista } from "@kasa/compartido/datos";
import { Pagina, estilos } from "@/componentes/Formulario";
import { supabase } from "@/lib/supabase";
import { useCuenta } from "@/lib/cuenta";
import { FormularioLista } from "@/secciones/listas/FormularioLista";

/** Nueva lista (RF-19), también desde Agregar. Al guardar abre la lista con el aviso "Lista creada". */
export default function NuevaLista() {
  const router = useRouter();
  const { sesion, familia } = useCuenta();
  if (!sesion || !familia) return null;

  return (
    <Pagina titulo="Nueva lista" subtitulo="Para las compras, las tareas o lo que haga falta.">
      <FormularioLista textoBoton="Crear lista" alGuardar={async (d) => {
        const id = await crearLista(supabase(), sesion.user.id, familia.id, d);
        router.replace(`/listas/${id}?creada=1`);
      }}>
        <Link className={estilos.enlace} href="/listas">Cancelar</Link>
      </FormularioLista>
    </Pagina>
  );
}
