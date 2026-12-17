"use client";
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
  if (!familia || !sesion) return null;
  return (
    <div className={n.angosta}>
      <h1 className={n.titulo}>Nueva nota</h1>
      <EditorNota inicial={borradorVacio()} puedeCambiarVisibilidad textoGuardar="Guardar nota"
        alCancelar={() => router.push("/notas")}
        alGuardar={async (b) => {
          await crearNota(supabase(), { duenioId: sesion.user.id, familiaId: familia.id, borrador: b });
          dejarAviso("Nota guardada");
          router.push("/notas");
        }} />
    </div>
  );
}
