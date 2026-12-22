"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { cuentaNueva } from "@kasa/compartido/dominio";
import { crearCuenta, nuevoId } from "@kasa/compartido/datos";
import { supabase } from "@/lib/supabase";
import f from "../finanzas/finanzas.module.css";
import { dejarAviso, useAdulto } from "./datos";
import { EditorCuenta } from "./EditorCuenta";

/** Nueva cuenta compartida (RF-34). */
export function NuevaCuenta() {
  const adulto = useAdulto();
  // Con cacheComponents la página se oculta: cambiar la key deja el formulario nuevo para la próxima vez.
  const [vuelta, setVuelta] = useState(0);
  return adulto ? <Formulario key={vuelta} familiaId={adulto.familiaId} alTerminar={() => setVuelta((v) => v + 1)} /> : null;
}

function Formulario({ familiaId, alTerminar }: { familiaId: string; alTerminar: () => void }) {
  const router = useRouter();
  const [id] = useState(nuevoId);
  const salir = () => {
    alTerminar();
    router.push("/finanzas/cuentas");
  };
  return (
    <div className={f.angosta}>
      <h1 className={f.titulo}>Nueva cuenta</h1>
      <EditorCuenta inicial={cuentaNueva()} textoGuardar="Guardar cuenta" alCancelar={salir}
        alGuardar={async (borrador) => {
          await crearCuenta(supabase(), { id, familiaId, borrador });
          dejarAviso("Cuenta guardada");
          salir();
        }} />
    </div>
  );
}
