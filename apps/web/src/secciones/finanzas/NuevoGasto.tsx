"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { borradorNuevo, claveDia, type Rol } from "@kasa/compartido/dominio";
import { crearGasto, nuevoId } from "@kasa/compartido/datos";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { dejarAviso, useOpcionesGasto } from "./datos";
import { EditorGasto } from "./EditorGasto";
import f from "./finanzas.module.css";

/** Nuevo gasto (acción Gasto del +): guarda y regresa a Finanzas con un aviso. */
export function NuevoGasto() {
  const { sesion, familia } = useCuenta();
  // Con cacheComponents la página se oculta en lugar de desmontarse: cambiar la key
  // al guardar o cancelar deja el formulario nuevo para la próxima vez.
  const [vuelta, setVuelta] = useState(0);
  if (!familia || !sesion) return null;
  return <Formulario key={vuelta} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} alTerminar={() => setVuelta((v) => v + 1)} />;
}

function Formulario({ yo, familiaId, rol, alTerminar }: { yo: string; familiaId: string; rol: Rol; alTerminar: () => void }) {
  const router = useRouter();
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el gasto.
  const [id] = useState(nuevoId);
  const { opciones, error, recargar } = useOpcionesGasto(familiaId);
  function salir() {
    alTerminar();
    router.push("/finanzas");
  }
  return (
    <div className={f.angosta}>
      <h1 className={f.titulo}>Nuevo gasto</h1>
      {opciones ? (
        <EditorGasto inicial={borradorNuevo({ yo, rol, categorias: opciones.categorias, hoy: claveDia(new Date()) })} rol={rol} yo={yo}
          categorias={opciones.categorias} integrantes={opciones.integrantes} nombrar={() => "Yo"} textoGuardar="Guardar gasto" alCancelar={salir}
          alGuardar={async (borrador, hoy) => {
            await crearGasto(supabase(), { id, familiaId, borrador, hoy });
            dejarAviso("Gasto guardado");
            salir();
          }} />
      ) : error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando el formulario" />}
    </div>
  );
}
