import { Pressable, Text, TextInput, View } from "react-native";
import { centavosDesdeTexto, dinero, formatear } from "@kasa/compartido/dinero";
import {
  FORMAS_DIVISION, calcularPartes, cambiarParticipante, textoSumaPorcentajes, type BorradorDivision, type FormaDivision,
} from "@kasa/compartido/dominio";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Segmentado } from "../../componentes/Opciones";
import { useTema, familia } from "../../tema";

interface Props {
  valor: BorradorDivision;
  alCambiar: (d: BorradorDivision) => void;
  /** Quienes se pueden elegir, en el orden en que se muestran: los adultos y quien ya estaba aunque haya salido. */
  personas: { id: string; nombre: string }[];
  monto: string;
  pagoId: string;
}

/**
 * Dividir un gasto (RF-37): No dividir, Partes iguales o Por porcentaje, entre quiénes y, al
 * lado de cada quien, su parte ya calculada. Igual que en web.
 */
export function CampoDivision({ valor, alCambiar, personas, monto, pagoId }: Props) {
  const { colores } = useTema();
  const orden = personas.map((p) => p.id);
  const partes = calcularPartes(centavosDesdeTexto(monto) ?? 0, pagoId, valor);

  function cambiarForma(forma: FormaDivision) {
    if (forma === "ninguna") return alCambiar({ ...valor, forma });
    // Al empezar a dividir, quien pagó viene marcado.
    const usuarios = valor.usuarios.length > 0 ? valor.usuarios : orden.filter((u) => u === pagoId);
    alCambiar({ ...valor, forma, usuarios });
  }

  const estilo = (extra?: object) => ({ fontFamily: familia.normal, fontSize: 16, color: colores.tinta, ...extra });
  return (
    <View style={{ gap: espacio.s }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 15, color: colores.tinta }}>Dividir</Text>
      <Segmentado etiqueta="Forma de dividir" valor={valor.forma} alCambiar={cambiarForma}
        opciones={FORMAS_DIVISION.map((x) => ({ valor: x.forma, texto: x.nombre }))} />
      {valor.forma === "ninguna" ? null : (
        <View accessibilityLabel="Entre quiénes" style={{ gap: espacio.xs }}>
          {personas.map((p) => {
            const elegido = valor.usuarios.includes(p.id);
            const parte = partes?.find((x) => x.usuarioId === p.id);
            const monto = elegido && parte ? formatear(dinero(parte.parteCentavos)) : "";
            return (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 52 }}>
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: elegido }}
                  accessibilityLabel={monto ? `${p.nombre}, ${monto}` : p.nombre}
                  onPress={() => alCambiar(cambiarParticipante(valor, p.id, !elegido, orden))}
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: tamano.toqueMinimo }}>
                  <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center",
                    borderColor: elegido ? colores.marca : colores.borde, backgroundColor: elegido ? colores.marca : "transparent" }}>
                    {elegido ? <Text style={{ fontFamily: familia.negrita, fontSize: 15, color: colores.sobreMarca }}>✓</Text> : null}
                  </View>
                  <Text style={estilo({ flex: 1 })}>{p.nombre}</Text>
                </Pressable>
                {elegido && valor.forma === "porcentaje" ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <TextInput accessibilityLabel={`Porcentaje de ${p.nombre}`} keyboardType="number-pad" maxLength={3}
                      value={valor.porcentajes[p.id] ?? ""} placeholderTextColor={colores.secundario}
                      onChangeText={(t) => alCambiar({ ...valor, porcentajes: { ...valor.porcentajes, [p.id]: t } })}
                      style={{ width: 64, minHeight: tamano.toqueMinimo, borderRadius: radio.control, borderWidth: 1.5, borderColor: colores.borde,
                        backgroundColor: colores.superficie, textAlign: "center", fontFamily: familia.normal, fontSize: 17, color: colores.tinta }} />
                    <Text importantForAccessibility="no" style={estilo()}>%</Text>
                  </View>
                ) : null}
                <Text importantForAccessibility="no" style={estilo({ minWidth: 84, textAlign: "right", color: colores.secundario })}>{monto}</Text>
              </View>
            );
          })}
          {valor.forma === "porcentaje" ? (
            <Text accessibilityLiveRegion="polite" style={estilo({ fontSize: 14, color: colores.secundario })}>{textoSumaPorcentajes(valor)}</Text>
          ) : null}
          {valor.usuarios.length < 2 ? (
            <Text style={estilo({ fontSize: 14, color: colores.secundario })}>Elige al menos a dos personas.</Text>
          ) : null}
        </View>
      )}
    </View>
  );
}
