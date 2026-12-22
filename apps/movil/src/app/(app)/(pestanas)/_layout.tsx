import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useTema, familia } from "../../../tema";
import { Tabs, TabList, TabSlot, TabTrigger } from "expo-router/ui";
import { SECCIONES } from "@kasa/compartido/navegacion";
import { BarraInferior } from "../../../navegacion/BarraInferior";
import { HojaAgregar } from "../../../navegacion/HojaAgregar";

/**
 * Las seis pestañas. Cada sección es su propia ruta: `inicio.tsx`, `perfil.tsx`, y las
 * carpetas `calendario/`, `listas/`, `notas/` y `finanzas/`, cada una con su propia pila para sus pantallas internas (la barra sigue visible).
 */
export default function PestanasLayout() {
  const [agregando, setAgregando] = useState(false);
  // Aviso oscuro al guardar desde el + (SPEC 15), encima de la barra.
  const [aviso, setAviso] = useState<string | null>(null);
  const { colores } = useTema();
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);
  return (
    <Tabs>
      <TabSlot />
      {/* Solo declara las rutas de las pestañas; los botones visibles están en BarraInferior. */}
      <TabList style={{ display: "none" }}>
        {SECCIONES.map((s) => <TabTrigger key={s.clave} name={s.clave} href={s.ruta} />)}
      </TabList>
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ marginHorizontal: 16, marginBottom: 8, minHeight: 52, flexDirection: "row", alignItems: "center",
          gap: 12, paddingLeft: 18, paddingRight: 8, borderRadius: 16, backgroundColor: colores.tinta }}>
          <Text style={{ flex: 1, fontFamily: familia.medio, fontSize: 15, color: colores.fondo }}>{aviso}</Text>
          <Pressable accessibilityRole="button" onPress={() => setAviso(null)} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center" }}>
            <Text style={{ fontFamily: familia.negrita, fontSize: 15, color: colores.fondo }}>Listo</Text>
          </Pressable>
        </View>
      ) : null}
      <View>
        <BarraInferior alAgregar={() => setAgregando(true)} />
      </View>
      <HojaAgregar abierta={agregando} alCerrar={() => setAgregando(false)} alGuardar={setAviso} />
    </Tabs>
  );
}
