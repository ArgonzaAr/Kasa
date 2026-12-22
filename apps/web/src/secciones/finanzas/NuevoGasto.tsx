"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { borradorNuevo, claveDia, divisionPropuesta, esAdulto, type Rol } from "@kasa/compartido/dominio";
import { crearGasto, nuevoId } from "@kasa/compartido/datos";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { dejarAviso, useOpcionesGasto } from "./datos";
import { EditorGasto } from "./EditorGasto";
import f from "./finanzas.module.css";

/** Nuevo gasto (acción Gasto del +): guarda y regresa a Finanzas con un aviso. */
export function NuevoGasto() {
  return <Suspense><Pantalla /></Suspense>;
}

function Pantalla() {
  const { sesion, familia } = useCuenta();
  // Desde Dinero de un Menor (SPEC 12): ?para= deja elegido Para quién.
  const para = useSearchParams().get("para");
  // Con cacheComponents la página se oculta en lugar de desmontarse: cambiar la key
  // al guardar o cancelar deja el formulario nuevo para la próxima vez.
  const [vuelta, setVuelta] = useState(0);
  if (!familia || !sesion) return null;
  return <Formulario key={`${vuelta}-${para}`} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} para={para} alTerminar={() => setVuelta((v) => v + 1)} />;
}

function Formulario({ yo, familiaId, rol, para, alTerminar }: { yo: string; familiaId: string; rol: Rol; para: string | null; alTerminar: () => void }) {
  const router = useRouter();
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el gasto.
  const [id] = useState(nuevoId);
  const { opciones, error, recargar } = useOpcionesGasto(familiaId, yo);
  function salir() {
    alTerminar();
    router.push("/finanzas");
  }
  return (
    <div className={f.angosta}>
      <h1 className={f.titulo}>Nuevo gasto</h1>
      {opciones ? (
        <EditorGasto inicial={{
          ...borradorNuevo({ yo, rol, categorias: opciones.categorias, hoy: claveDia(new Date()) }),
          ...(esAdulto(rol) && para && opciones.integrantes.some((i) => i.id === para) ? { beneficiarioId: para } : {}),
        }} editando={!!para} rol={rol} yo={yo}
          categorias={opciones.categorias} integrantes={opciones.integrantes} nombrar={() => "Yo"} textoGuardar="Guardar gasto" alCancelar={salir}
          cuentas={opciones.cuentas}
          division={esAdulto(rol)
            ? divisionPropuesta(opciones.predeterminada, opciones.integrantes.filter((i) => esAdulto(i.rol)).map((i) => i.id))
            : undefined}
          alGuardar={async (borrador, hoy, division) => {
            await crearGasto(supabase(), { id, familiaId, borrador, hoy, division });
            dejarAviso("Gasto guardado");
            salir();
          }} />
      ) : error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando el formulario" />}
    </div>
  );
}
