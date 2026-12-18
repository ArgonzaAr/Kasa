"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { camposNuevos } from "@kasa/compartido/dominio";
import { crearEvento } from "@kasa/compartido/datos";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { avisoGuardado, dejarAviso } from "./datos";
import { EditorEvento } from "./EditorEvento";
import c from "./calendario.module.css";

/** Nuevo evento (acción Evento del +): guarda y regresa al calendario con un aviso. */
export function NuevoEvento() {
  const { sesion, familia } = useCuenta();
  // Con cacheComponents la página se oculta en lugar de desmontarse: cambiar la key
  // al guardar o cancelar deja el formulario nuevo para la próxima vez.
  const [vuelta, setVuelta] = useState(0);
  if (!familia || !sesion) return null;
  return <Formulario key={vuelta} usuarioId={sesion.user.id} familiaId={familia.id} alTerminar={() => setVuelta((v) => v + 1)} />;
}

function Formulario({ usuarioId, familiaId, alTerminar }: { usuarioId: string; familiaId: string; alTerminar: () => void }) {
  const router = useRouter();
  const [inicial] = useState(() => camposNuevos(new Date()));
  function salir() {
    alTerminar();
    router.push("/calendario");
  }
  return (
    <div className={c.angosta}>
      <h1 className={c.titulo}>Nuevo evento</h1>
      <EditorEvento inicial={inicial} puedeCambiarVisibilidad textoGuardar="Guardar evento" alCancelar={salir}
        alGuardar={async (borrador) => {
          const { recordatorioGuardado } = await crearEvento(supabase(), { usuarioId, familiaId, borrador });
          dejarAviso(avisoGuardado(recordatorioGuardado));
          salir();
        }} />
    </div>
  );
}
