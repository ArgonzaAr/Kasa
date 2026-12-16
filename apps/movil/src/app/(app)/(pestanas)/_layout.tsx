import { useState } from "react";
import { View } from "react-native";
import { Tabs, TabList, TabSlot, TabTrigger } from "expo-router/ui";
import { SECCIONES } from "@kasa/compartido/navegacion";
import { BarraInferior } from "../../../navegacion/BarraInferior";
import { HojaAgregar } from "../../../navegacion/HojaAgregar";

/**
 * Las seis pestañas. Cada sección es su propia ruta: `inicio.tsx`, `calendario.tsx`,
 * `finanzas.tsx`, `perfil.tsx`, y las carpetas `listas/` y `notas/`, cada una con su
 * propia pila para sus pantallas internas (la barra sigue visible).
 */
export default function PestanasLayout() {
  const [agregando, setAgregando] = useState(false);
  return (
    <Tabs>
      <TabSlot />
      {/* Solo declara las rutas de las pestañas; los botones visibles están en BarraInferior. */}
      <TabList style={{ display: "none" }}>
        {SECCIONES.map((s) => <TabTrigger key={s.clave} name={s.clave} href={s.ruta} />)}
      </TabList>
      <View>
        <BarraInferior alAgregar={() => setAgregando(true)} />
      </View>
      <HojaAgregar abierta={agregando} alCerrar={() => setAgregando(false)} />
    </Tabs>
  );
}
