import { router } from "expo-router";
import { crearLista } from "@kasa/compartido/datos";
import { Pantalla } from "../../../../componentes/Pantalla";
import { supabase } from "../../../../datos/supabase";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { FormularioLista } from "../../../../secciones/listas/FormularioLista";

/** Nueva lista (RF-19), también desde el +. Al guardar abre la lista con el aviso "Lista creada". */
export default function NuevaLista() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  if (!sesion || !familia) return null;

  return (
    <Pantalla titulo="Nueva lista" subtitulo="Para las compras, las tareas o lo que haga falta." enPestana>
      <FormularioLista textoBoton="Crear lista" alGuardar={async (d) => {
        const id = await crearLista(supabase, sesion.user.id, familia.id, d);
        router.replace({ pathname: "/listas/[id]", params: { id, creada: "1" } });
      }} />
    </Pantalla>
  );
}
