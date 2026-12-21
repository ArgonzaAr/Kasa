import { Pressable, Text, View } from "react-native";
import { detalleMovimiento, iconoMovimiento, montoConSigno, nombreCategoriaPersonal, type MovimientoPersonal } from "@kasa/compartido/dominio";
import { espacio, radio } from "@kasa/compartido/tokens";
import { Icono } from "../../componentes/Icono";
import { useTema, familia } from "../../tema";

/** Un movimiento en la lista del mes: categoría, si entró o salió, nota y monto. */
export function FilaMovimiento({ movimiento: m, alPresionar }: { movimiento: MovimientoPersonal; alPresionar: () => void }) {
  const { colores } = useTema();
  const categoria = nombreCategoriaPersonal(m.tipo, m.categoria);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${categoria}. ${detalleMovimiento(m)}. ${montoConSigno(m)}`} onPress={alPresionar}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingVertical: 10,
        paddingHorizontal: espacio.m, borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      <Icono nombre={iconoMovimiento(m)} color={colores.marcaTexto} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{categoria}</Text>
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{detalleMovimiento(m)}</Text>
      </View>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.tinta, fontVariant: ["tabular-nums"] }}>{montoConSigno(m)}</Text>
    </Pressable>
  );
}
