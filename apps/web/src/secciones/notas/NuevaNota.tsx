"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { borradorVacio } from "@kasa/compartido/dominio";
import { crearNota } from "@kasa/compartido/datos";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { dejarAviso } from "./datos";
import { EditorNota } from "./EditorNota";
import n from "./notas.module.css";

/** Nueva nota (acción Nota del +): guarda y lleva a Notas con el aviso "Nota guardada". */
export function NuevaNota() {
  const router = useRouter();
  const { sesion, familia } = useCuenta();
  // Con cacheComponents la página se oculta en lugar de desmontarse: cambiar la key
  // al guardar o cancelar deja el editor vacío para la próxima nota.
  const [vuelta, setVuelta] = useState(0);
  if (!familia || !sesion) return null;
  return (
    <div className={n.angosta}>
      <h1 className={n.titulo}>Nueva nota</h1>
      <EditorNota key={vuelta} inicial={borradorVacio()} puedeCambiarVisibilidad textoGuardar="Guardar nota"
        alCancelar={() => {
          setVuelta((v) => v + 1);
          router.push("/notas");
        }}
        alGuardar={async (b) => {
          await crearNota(supabase(), { duenioId: sesion.user.id, familiaId: familia.id, borrador: b });
          dejarAviso("Nota guardada");
          setVuelta((v) => v + 1);
          router.push("/notas");
        }} />
    </div>
  );
}
