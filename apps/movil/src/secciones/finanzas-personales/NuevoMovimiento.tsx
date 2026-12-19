import { useState } from "react";
import { claveDia, movimientoNuevo } from "@kasa/compartido/dominio";
import { crearMovimiento, nuevoIdEvento } from "@kasa/compartido/datos";
import { Pantalla } from "../../componentes/Pantalla";
import { supabase } from "../../datos/supabase";
import { dejarAviso, irAPersonales, useMiId } from "./datos";
import { EditorMovimiento } from "./EditorMovimiento";

/** Nuevo movimiento personal: guarda y regresa a Mis finanzas con un aviso. */
export function NuevoMovimiento() {
  const yo = useMiId();
  return (
    <Pantalla titulo="Nuevo movimiento" subtitulo="Solo tú lo ves. No cuenta en los gastos de la casa." enPestana>
      {yo ? <Formulario key={yo} yo={yo} /> : null}
    </Pantalla>
  );
}

function Formulario({ yo }: { yo: string }) {
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el movimiento.
  const [id] = useState(nuevoIdEvento);
  const [inicial] = useState(() => movimientoNuevo(claveDia(new Date())));
  return (
    <EditorMovimiento inicial={inicial} textoGuardar="Guardar" alCancelar={irAPersonales}
      alGuardar={async (borrador, hoy) => {
        await crearMovimiento(supabase, { id, usuarioId: yo, borrador, hoy });
        dejarAviso("Movimiento guardado");
        irAPersonales();
      }} />
  );
}
