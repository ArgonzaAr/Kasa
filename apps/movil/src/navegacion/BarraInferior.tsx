import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { obtenerPerfil } from "@kasa/compartido/datos";
import type { ColorIntegrante } from "@kasa/compartido/tokens";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import { SECCIONES, SECCIONES_ANTES_DEL_MAS, type Seccion } from "@kasa/compartido/navegacion";
import { radio, tamano } from "@kasa/compartido/tokens";
import { Icono } from "../componentes/Icono";
import { useTema, familia } from "../tema";
import { Avatar } from "../componentes/Avatar";
import { useSesion } from "../datos/sesion";
import { supabase } from "../datos/supabase";

/** El avatar de quien usa la app en la pestaña Perfil; mientras carga, el ícono. */
function IconoPerfil({ color }: { color: string }) {
  const yo = useYo();
  return yo ? <Avatar nombre={yo.nombre} color={yo.color} fotoRuta={yo.fotoRuta} tamano={24} /> : <Icono nombre="perfil" color={color} />;
}

/** Nombre, color y foto de quien usa la app. */
function useYo() {
  const { sesion } = useSesion();
  const [yo, setYo] = useState<{ nombre: string; color: ColorIntegrante | null; fotoRuta: string | null } | null>(null);
  const id = sesion?.user.id;
  useEffect(() => {
    if (!id) return;
    obtenerPerfil(supabase, id).then((p) => setYo({ nombre: p.nombre, color: p.color, fotoRuta: p.foto_ruta }), () => {});
  }, [id]);
  return yo;
}

/**
 * Barra inferior de siete elementos (especificación, sección 2): Inicio, Calendario, Listas,
 * el + integrado al centro (no flota sobre el contenido), Notas, Finanzas y Perfil.
 * La pestaña actual se marca con el estado "seleccionada", el texto en negritas y una
 * píldora detrás del ícono, no solo con color.
 */
export function BarraInferior({ alAgregar }: { alAgregar: () => void }) {
  const { colores } = useTema();
  const margen = useSafeAreaInsets();
  const antes = SECCIONES.slice(0, SECCIONES_ANTES_DEL_MAS);
  const despues = SECCIONES.slice(SECCIONES_ANTES_DEL_MAS);
  return (
    <View accessibilityRole="tablist"
      style={{ flexDirection: "row", alignItems: "stretch", minHeight: tamano.barraInferior + margen.bottom, paddingBottom: margen.bottom,
        paddingHorizontal: 4, backgroundColor: colores.fondo, borderTopWidth: 1, borderTopColor: colores.borde }}>
      {antes.map((s) => <Pestana key={s.clave} seccion={s} />)}
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Agregar" accessibilityHint="Abre Evento, Lista, Nota y Gasto"
          onPress={alAgregar}
          style={({ pressed }) => ({ width: tamano.botonMas, height: tamano.botonMas, borderRadius: radio.boton, alignItems: "center", justifyContent: "center",
            backgroundColor: pressed ? colores.marcaPresionada : colores.marca })}>
          <Icono nombre="mas" color={colores.sobreMarca} tamano={28} grosor={2.5} />
        </Pressable>
      </View>
      {despues.map((s) => <Pestana key={s.clave} seccion={s} />)}
    </View>
  );
}

function Pestana({ seccion }: { seccion: Seccion }) {
  return (
    <TabTrigger name={seccion.clave} asChild>
      <BotonPestana seccion={seccion} />
    </TabTrigger>
  );
}

/** TabTrigger le pasa isFocused, onPress y ref (React 19: ref es una prop). */
function BotonPestana({ seccion, isFocused, href: _href, ref, ...props }: TabTriggerSlotProps & { seccion: Seccion }) {
  const { colores } = useTema();
  const color = isFocused ? colores.marcaTexto : colores.secundario;
  return (
    // El tipo de ref que declara expo-router/ui es el del componente View, no el de su instancia.
    <Pressable ref={ref as never} {...props} accessibilityRole="tab" accessibilityLabel={seccion.nombre} accessibilityState={{ selected: !!isFocused }}
      style={{ flex: 1, minHeight: tamano.barraInferior, alignItems: "center", justifyContent: "center", gap: 2, paddingVertical: 6 }}>
      <View style={{ width: 48, height: 30, borderRadius: radio.completo, alignItems: "center", justifyContent: "center",
        backgroundColor: isFocused ? colores.azulClaro : "transparent" }}>
        {/* En Perfil, el avatar de quien usa la app, con su color (prototipo, SPEC 14). */}
        {seccion.clave === "perfil" ? <IconoPerfil color={color} /> : <Icono nombre={seccion.icono} color={color} />}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.3}
        style={{ fontFamily: isFocused ? familia.negrita : familia.medio, fontSize: 11, color }}>
        {seccion.nombre}
      </Text>
    </Pressable>
  );
}
