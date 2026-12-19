"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { claveDia, movimientoNuevo } from "@kasa/compartido/dominio";
import { crearMovimiento, nuevoIdEvento } from "@kasa/compartido/datos";
import { supabase } from "@/lib/supabase";
import { dejarAviso, useMiId } from "./datos";
import { EditorMovimiento } from "./EditorMovimiento";
import p from "./personales.module.css";

/** Nuevo movimiento personal: guarda y regresa a Mis finanzas con un aviso. */
export function NuevoMovimiento() {
  const yo = useMiId();
  // Con cacheComponents la página se oculta en lugar de desmontarse: cambiar la key
  // al guardar o cancelar deja el formulario nuevo para la próxima vez.
  const [vuelta, setVuelta] = useState(0);
  return yo ? <Formulario key={`${yo}-${vuelta}`} yo={yo} alTerminar={() => setVuelta((v) => v + 1)} /> : null;
}

function Formulario({ yo, alTerminar }: { yo: string; alTerminar: () => void }) {
  const router = useRouter();
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el movimiento.
  const [id] = useState(nuevoIdEvento);
  const [inicial] = useState(() => movimientoNuevo(claveDia(new Date())));
  function salir() {
    alTerminar();
    router.push("/finanzas/personal");
  }
  return (
    <div className={p.angosta}>
      <header>
        <h1 className={p.titulo}>Nuevo movimiento</h1>
        <p className={p.ayuda}>Solo tú lo ves. No cuenta en los gastos de la casa.</p>
      </header>
      <EditorMovimiento inicial={inicial} textoGuardar="Guardar" alCancelar={salir}
        alGuardar={async (borrador, hoy) => {
          await crearMovimiento(supabase(), { id, usuarioId: yo, borrador, hoy });
          dejarAviso("Movimiento guardado");
          salir();
        }} />
    </div>
  );
}
