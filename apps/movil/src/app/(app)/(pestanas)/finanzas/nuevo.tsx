import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { borradorNuevo, claveDia, divisionPropuesta, esAdulto, type Rol } from "@kasa/compartido/dominio";
import { crearGasto, nuevoId } from "@kasa/compartido/datos";
import { BannerError, Esqueleto } from "../../../../componentes/Estados";
import { Pantalla } from "../../../../componentes/Pantalla";
import { useFamilia } from "../../../../datos/familia";
import { useSesion } from "../../../../datos/sesion";
import { supabase } from "../../../../datos/supabase";
import { dejarAviso, irAFinanzas, useOpcionesGasto } from "../../../../secciones/finanzas/datos";
import { EditorGasto } from "../../../../secciones/finanzas/EditorGasto";

/** Nuevo gasto (acción Gasto del +): guarda y regresa a Finanzas con un aviso. */
export default function NuevoGasto() {
  // Desde Dinero de un Menor (SPEC 12): ?para= deja elegido Para quién.
  const { para } = useLocalSearchParams<{ para?: string }>();
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  return (
    <Pantalla titulo="Nuevo gasto" enPestana>
      {sesion && familia ? <Formulario key={para ?? ""} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} para={para} /> : null}
    </Pantalla>
  );
}

function Formulario({ yo, familiaId, rol, para }: { yo: string; familiaId: string; rol: Rol; para?: string }) {
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el gasto.
  const [id] = useState(nuevoId);
  const { opciones, error, recargar } = useOpcionesGasto(familiaId, yo);
  if (!opciones) {
    return error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando el formulario" />;
  }
  return (
    <EditorGasto inicial={{
      ...borradorNuevo({ yo, rol, categorias: opciones.categorias, hoy: claveDia(new Date()) }),
      ...(esAdulto(rol) && para && opciones.integrantes.some((i) => i.id === para) ? { beneficiarioId: para } : {}),
    }} editando={!!para} rol={rol} yo={yo}
      categorias={opciones.categorias} integrantes={opciones.integrantes} nombrar={() => "Yo"} textoGuardar="Guardar gasto" alCancelar={irAFinanzas}
      cuentas={opciones.cuentas}
      division={esAdulto(rol)
        ? divisionPropuesta(opciones.predeterminada, opciones.integrantes.filter((i) => esAdulto(i.rol)).map((i) => i.id))
        : undefined}
      alGuardar={async (borrador, hoy, division) => {
        await crearGasto(supabase, { id, familiaId, borrador, hoy, division });
        dejarAviso("Gasto guardado");
        irAFinanzas();
      }} />
  );
}
