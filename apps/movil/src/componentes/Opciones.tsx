import { Pressable, Text, View } from "react-native";
import { espacio, radio, tamano, coloresIntegrante, textoSobreIntegrante, clavesColorIntegrante, type ColorIntegrante } from "@kasa/compartido/tokens";
import { useTema, familia } from "../tema";

/** Control segmentado (selección con estado accesible, no solo color). */
export function Segmentado<T extends string>({ opciones, valor, alCambiar, etiqueta }:
  { opciones: { valor: T; texto: string }[]; valor: T; alCambiar: (v: T) => void; etiqueta: string }) {
  const { colores } = useTema();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta}
      style={{ flexDirection: "row", backgroundColor: colores.superficie, borderRadius: radio.control, padding: 4, gap: 4 }}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable key={o.valor} accessibilityRole="radio" accessibilityState={{ checked: activo }} onPress={() => alCambiar(o.valor)}
            style={{ flex: 1, minHeight: tamano.toqueMinimo, borderRadius: radio.control - 4, alignItems: "center", justifyContent: "center",
              backgroundColor: activo ? colores.fondo : "transparent", borderWidth: activo ? 1 : 0, borderColor: colores.borde }}>
            <Text style={{ fontFamily: activo ? familia.seminegrita : familia.medio, fontSize: 15, color: activo ? colores.marcaTexto : colores.secundario }}>
              {o.texto}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Selector de los 8 colores de integrante, con nombre accesible y marca visible. */
export function SelectorColor({ valor, alCambiar, ocupados = [] }:
  { valor: ColorIntegrante | null; alCambiar: (c: ColorIntegrante) => void; ocupados?: ColorIntegrante[] }) {
  const { colores } = useTema();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Color" style={{ flexDirection: "row", flexWrap: "wrap", gap: espacio.m }}>
      {clavesColorIntegrante.map((c) => {
        const activo = c === valor;
        const ocupado = ocupados.includes(c) && !activo;
        return (
          <Pressable key={c} accessibilityRole="radio" accessibilityState={{ checked: activo }}
            accessibilityLabel={`${coloresIntegrante[c].nombre}${ocupado ? ", ya lo usa alguien" : ""}`}
            onPress={() => alCambiar(c)}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: coloresIntegrante[c].hex, alignItems: "center", justifyContent: "center",
              borderWidth: activo ? 3 : 0, borderColor: colores.tinta, opacity: ocupado ? 0.55 : 1 }}>
            {activo ? <Text style={{ color: textoSobreIntegrante, fontFamily: familia.negrita, fontSize: 18 }}>✓</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Fila tocable de una lista (por ejemplo, un integrante). */
export function Fila({ izquierda, titulo, detalle, alPresionar, etiqueta }:
  { izquierda?: React.ReactNode; titulo: string; detalle?: string; alPresionar?: () => void; etiqueta?: string }) {
  const { colores } = useTema();
  return (
    <Pressable accessibilityRole={alPresionar ? "button" : undefined} accessibilityLabel={etiqueta} disabled={!alPresionar} onPress={alPresionar}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingVertical: espacio.s,
        paddingHorizontal: espacio.m, borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      {izquierda}
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{titulo}</Text>
        {detalle ? <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{detalle}</Text> : null}
      </View>
      {alPresionar ? <Text style={{ color: colores.secundario, fontSize: 20 }}>›</Text> : null}
    </Pressable>
  );
}
