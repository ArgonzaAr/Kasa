import { Text, View } from "react-native";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { resumirPersonal, textoDiferencia, type MovimientoPersonal } from "@kasa/compartido/dominio";
import { espacio, radio } from "@kasa/compartido/tokens";
import { useTema, familia } from "../../tema";

/** Ingresos, gastos y diferencia del mes (RF-43). La diferencia va con palabras, no con color. */
export function ResumenPersonal({ movimientos }: { movimientos: MovimientoPersonal[] }) {
  const { colores } = useTema();
  const r = resumirPersonal(movimientos);
  const total = (nombre: string, centavos: number) => {
    const monto = formatear(dinero(centavos));
    return (
      <View accessible accessibilityLabel={`${nombre}: ${monto}`}
        style={{ flexGrow: 1, flexBasis: 140, padding: espacio.l, borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{nombre}</Text>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 20, color: colores.tinta }}>{monto}</Text>
      </View>
    );
  };
  return (
    <View style={{ gap: espacio.l }}>
      <Text style={{ fontFamily: familia.negrita, fontSize: 28, letterSpacing: -0.5, color: colores.tinta }}>{textoDiferencia(r.diferenciaCentavos)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espacio.m }}>
        {total("Ingresos", r.ingresosCentavos)}
        {total("Gastos", r.gastosCentavos)}
      </View>
    </View>
  );
}
