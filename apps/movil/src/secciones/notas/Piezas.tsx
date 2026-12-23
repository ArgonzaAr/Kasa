import { Pressable, Text, View } from "react-native";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { haceCuanto, nombreVisibilidadNota, progresoCasillas, resumenNota, tituloVisible, type Nota } from "@kasa/compartido/dominio";
import { useTema, familia } from "../../tema";

/** Casilla tocable de 44 × 44 o más, con estado "marcada" para lectores de pantalla. */
export function Casillero({ marcada, texto, alCambiar, deshabilitada, etiqueta }:
  { marcada: boolean; texto?: string; alCambiar: (v: boolean) => void; deshabilitada?: boolean; etiqueta?: string }) {
  const { colores } = useTema();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: marcada, disabled: !!deshabilitada }}
      accessibilityLabel={etiqueta ?? texto} disabled={deshabilitada} onPress={() => alCambiar(!marcada)} hitSlop={4}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: tamano.toqueMinimo + 4,
        minWidth: tamano.toqueMinimo, paddingHorizontal: texto ? espacio.s : 0, borderRadius: radio.control,
        backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center",
        borderColor: marcada ? colores.marca : colores.secundario, backgroundColor: marcada ? colores.marca : "transparent",
        opacity: deshabilitada ? 0.6 : 1 }}>
        {marcada ? <Text style={{ color: colores.sobreMarca, fontFamily: familia.negrita, fontSize: 16 }}>✓</Text> : null}
      </View>
      {texto ? (
        <Text style={{ flex: 1, fontFamily: familia.normal, fontSize: 17, color: marcada ? colores.secundario : colores.tinta,
          textDecorationLine: marcada ? "line-through" : "none" }}>{texto}</Text>
      ) : null}
    </Pressable>
  );
}

/** Familiar o Personal, siempre a la vista, y si está fijada. */
export function Etiquetas({ nota }: { nota: Nota }) {
  const { colores } = useTema();
  const chip = (texto: string, relleno: boolean) => (
    <View key={texto} style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: radio.completo, borderWidth: 1.5,
      borderColor: relleno ? "transparent" : colores.borde, backgroundColor: relleno ? colores.azulClaro : colores.fondo }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 13, color: colores.marcaTexto }}>{texto}</Text>
    </View>
  );
  return (
    <>
      {chip(nombreVisibilidadNota[nota.visibilidad], nota.visibilidad === "personal")}
      {nota.fijada ? chip("Fijada", false) : null}
    </>
  );
}

export function autoria(nota: Nota, yo: string | undefined, nombres: Map<string, string>): string {
  const quien = nota.duenioId === yo ? "Tú" : nombres.get(nota.duenioId);
  const cuando = haceCuanto(nota.actualizadoEn);
  return quien ? `${quien}, ${cuando}` : cuando;
}

export function TarjetaNota({ nota, yo, nombres, alPresionar }:
  { nota: Nota; yo: string | undefined; nombres: Map<string, string>; alPresionar: () => void }) {
  const { colores } = useTema();
  const progreso = progresoCasillas(nota.contenido);
  const resumen = resumenNota(nota.contenido, 100);
  const titulo = tituloVisible(nota);
  return (
    <Pressable accessibilityRole="button" onPress={alPresionar}
      accessibilityLabel={[titulo, nombreVisibilidadNota[nota.visibilidad], nota.fijada ? "fijada" : null, progreso ? `${progreso} hechas` : null, resumen]
        .filter(Boolean).join(". ")}
      // Como el prototipo (SPEC 19): las fijadas con fondo azul claro, las demás con borde.
      style={({ pressed }) => ({ gap: espacio.s, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1.5,
        borderColor: nota.fijada ? "transparent" : colores.borde,
        backgroundColor: pressed ? colores.borde : nota.fijada ? colores.azulClaro : colores.fondo })}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{titulo}</Text>
      {resumen ? <Text numberOfLines={3} style={{ fontFamily: familia.normal, fontSize: 15, lineHeight: 21, color: colores.secundario }}>{resumen}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: espacio.s }}>
        <Etiquetas nota={nota} />
        {progreso ? <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{progreso}</Text> : null}
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{autoria(nota, yo, nombres)}</Text>
      </View>
    </Pressable>
  );
}
