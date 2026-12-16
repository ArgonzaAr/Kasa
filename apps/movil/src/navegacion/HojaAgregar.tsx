import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { AVISO_PRONTO } from "@kasa/compartido/navegacion";
import { espacio, radio } from "@kasa/compartido/tokens";
import { HojaInferior } from "../componentes/HojaInferior";
import { Icono } from "../componentes/Icono";
import { accionesAgregar } from "./acciones";
import { useTema, familia } from "../tema";

/** Hoja del botón +: Evento, Lista, Nota y Gasto. Las que aún no existen dicen "Llega pronto". */
export function HojaAgregar({ abierta, alCerrar }: { abierta: boolean; alCerrar: () => void }) {
  const { colores } = useTema();
  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo="Agregar" descripcion="¿Qué quieres agregar?">
      <View style={{ gap: espacio.s }}>
        {accionesAgregar.map((a) => (
          <Pressable key={a.clave} accessibilityRole="button"
            accessibilityLabel={`${a.nombre}, ${a.disponible ? a.descripcion : AVISO_PRONTO}`}
            onPress={() => {
              alCerrar();
              router.navigate(a.ruta as Href);
            }}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingVertical: espacio.s,
              paddingHorizontal: espacio.m, borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colores.azulClaro, alignItems: "center", justifyContent: "center" }}>
              <Icono nombre={a.icono} color={colores.marcaTexto} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{a.nombre}</Text>
              <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{a.disponible ? a.descripcion : AVISO_PRONTO}</Text>
            </View>
            <Icono nombre="siguiente" color={colores.secundario} tamano={20} />
          </Pressable>
        ))}
      </View>
    </HojaInferior>
  );
}
