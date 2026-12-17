import { borradorVacio } from "@kasa/compartido/dominio";
import { crearNota } from "@kasa/compartido/datos";
import { Pantalla } from "../../../../componentes/Pantalla";
import { supabase } from "../../../../datos/supabase";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { dejarAviso, irANotas } from "../../../../secciones/notas/datos";
import { EditorNota } from "../../../../secciones/notas/EditorNota";

/** Nueva nota (acción Nota del +): guarda y lleva a Notas con el aviso "Nota guardada". */
export default function NuevaNota() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  return (
    <Pantalla titulo="Nueva nota" enPestana>
      {sesion && familia ? (
        <EditorNota inicial={borradorVacio()} puedeCambiarVisibilidad textoGuardar="Guardar nota" alCancelar={irANotas}
          alGuardar={async (b) => {
            await crearNota(supabase, { duenioId: sesion.user.id, familiaId: familia.id, borrador: b });
            dejarAviso("Nota guardada");
            irANotas();
          }} />
      ) : null}
    </Pantalla>
  );
}
