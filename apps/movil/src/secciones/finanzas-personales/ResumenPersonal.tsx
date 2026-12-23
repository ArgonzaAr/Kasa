import { Text, View } from "react-native";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { avanceDelMes, resumirPersonal, textoDiferencia, type MovimientoPersonal } from "@kasa/compartido/dominio";
import { espacio, radio } from "@kasa/compartido/tokens";
import { useTema, familia } from "../../tema";

/**
 * Mío del mes (RF-43, SPEC 20): lo que te queda en grande, la frase de siempre (la diferencia
 * con palabras, no con color) y cuánto de lo que entró ya se gastó. Igual que en web.
 */
export function ResumenPersonal({ movimientos }: { movimientos: MovimientoPersonal[] }) {
  const { colores } = useTema();
  const r = resumirPersonal(movimientos);
  const avance = avanceDelMes(r);
  const ingresos = formatear(dinero(r.ingresosCentavos));
  const gastos = formatear(dinero(r.gastosCentavos));
  const texto = { fontFamily: familia.normal, fontSize: 17, color: colores.secundario } as const;
  const fuerte = { fontFamily: familia.negrita, color: colores.tinta } as const;
  return (
    <View style={{ gap: espacio.xl, paddingVertical: 24, paddingHorizontal: espacio.xl, borderRadius: radio.seccionGrande, backgroundColor: colores.superficie }}>
      <View accessible style={{ gap: espacio.xs }}>
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>Solo tú ves esta parte</Text>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.secundario }}>
          {r.diferenciaCentavos >= 0 ? "Te queda este mes" : "Gastaste de más este mes"}
        </Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: familia.negrita, fontSize: 52, letterSpacing: -2, color: colores.tinta }}>
          {formatear(dinero(Math.abs(r.diferenciaCentavos)))}
        </Text>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{textoDiferencia(r.diferenciaCentavos)}</Text>
      </View>
      <View style={{ gap: espacio.s }}>
        {avance !== null ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Lo gastado de lo que entró"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(avance) }}
            style={{ height: 20, borderRadius: 10, overflow: "hidden", backgroundColor: colores.fondo }}>
            <View style={{ height: 20, minWidth: 4, width: `${avance}%`, backgroundColor: colores.marca }} />
          </View>
        ) : null}
        <Text style={texto}>
          {avance !== null ? <><Text style={fuerte}>{gastos}</Text> gastado de <Text style={fuerte}>{ingresos}</Text> que entró</>
            : <><Text style={fuerte}>{gastos}</Text> gastado; todavía no entra nada este mes.</>}
        </Text>
      </View>
    </View>
  );
}
