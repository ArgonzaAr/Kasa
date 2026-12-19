import { useState } from "react";
import { camposNuevos } from "@kasa/compartido/dominio";
import { crearEvento } from "@kasa/compartido/datos";
import { Pantalla } from "../../../../componentes/Pantalla";
import { supabase } from "../../../../datos/supabase";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { activarAvisos } from "../../../../datos/push";
import { avisoGuardado, dejarAviso, irACalendario } from "../../../../secciones/calendario/datos";
import { EditorEvento } from "../../../../secciones/calendario/EditorEvento";

/** Nuevo evento (acción Evento del +): guarda y regresa al calendario con un aviso. */
export default function NuevoEvento() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const [inicial] = useState(() => camposNuevos(new Date()));
  return (
    <Pantalla titulo="Nuevo evento" enPestana>
      {sesion && familia ? (
        <EditorEvento inicial={inicial} puedeCambiarVisibilidad textoGuardar="Guardar evento" alCancelar={irACalendario}
          alGuardar={async (borrador) => {
            const { recordatorioGuardado } = await crearEvento(supabase, { usuarioId: sesion.user.id, familiaId: familia.id, borrador });
            dejarAviso(avisoGuardado(recordatorioGuardado));
            irACalendario();
            // El permiso y el registro del teléfono van después de guardar, sin esperar: así no compiten con el guardado (SPEC 06).
            if (borrador.anticipacion !== "ninguno") void activarAvisos();
          }} />
      ) : null}
    </Pantalla>
  );
}
