import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { coloresIntegrante, espacio, radio, tamano, type ColorIntegrante, type Paleta } from "@kasa/compartido/tokens";
import { nombreTipoEvento, nombreVisibilidadNota, textoHorario } from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { useTema, familia } from "../../tema";

/** Color del integrante (RN-18); gris si ya no está en la familia. */
export const fondoDe = (color: ColorIntegrante | null, colores: Paleta) => (color ? coloresIntegrante[color].hex : colores.secundario);

export const conMayuscula = (t: string) => t.charAt(0).toLocaleUpperCase("es") + t.slice(1);

/**
 * Un evento en la agenda, en el día elegido o en Inicio. El color siempre va con el nombre de la persona.
 * `paso`: ya terminó; se atenúa y lo dice en texto, no solo con el tono.
 */
export function FilaEvento({ evento, yo, personas, alPresionar, paso = false }:
  { evento: Evento; yo: string; personas: Map<string, Persona>; alPresionar: () => void; paso?: boolean }) {
  const { colores } = useTema();
  const quien = evento.duenioId === yo ? "Tú" : personas.get(evento.duenioId)?.nombre;
  const partes = [
    textoHorario(evento),
    evento.tipo === "evento" ? null : nombreTipoEvento[evento.tipo],
    evento.visibilidad === "personal" ? nombreVisibilidadNota.personal : null,
    // En un cumpleaños automático el nombre ya está en el título.
    evento.esCumpleaniosAuto ? null : quien,
    paso ? "Ya pasó" : null,
  ].filter(Boolean);
  const abre = !evento.esCumpleaniosAuto;
  return (
    <Pressable accessible accessibilityRole={abre ? "button" : "text"} accessibilityLabel={[evento.titulo, ...partes].join(". ")}
      disabled={!abre} onPress={alPresionar}
      style={({ pressed }) => ({ flexDirection: "row", gap: espacio.m, minHeight: 64, paddingVertical: 10, paddingHorizontal: espacio.m,
        borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      <View style={{ width: 6, borderRadius: 3, backgroundColor: fondoDe(evento.color, colores), opacity: paso ? 0.4 : 1 }} />
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ fontFamily: paso ? familia.normal : familia.seminegrita, fontSize: 17, color: paso ? colores.secundario : colores.tinta }}>
          {evento.titulo}
        </Text>
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{partes.join(" · ")}</Text>
      </View>
    </Pressable>
  );
}

/** Título de un día con su contenido. */
export function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { colores } = useTema();
  return (
    <View style={{ gap: espacio.m }}>
      <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 18, color: colores.tinta }}>{conMayuscula(titulo)}</Text>
      {children}
    </View>
  );
}

/** Se ve como un campo, pero al tocarlo abre algo para elegir. */
export function CampoElegir({ etiqueta, valor, vacio, alPresionar }: { etiqueta: string; valor: string; vacio: string; alPresionar: () => void }) {
  const { colores } = useTema();
  return (
    <View style={{ flexGrow: 1, flexBasis: 140, gap: espacio.xs }}>
      <Text importantForAccessibility="no" accessibilityElementsHidden
        style={{ fontFamily: familia.seminegrita, fontSize: 15, color: colores.tinta }}>{etiqueta}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${valor || vacio}`} accessibilityHint="Toca para elegir" onPress={alPresionar}
        style={({ pressed }) => ({ minHeight: tamano.toqueMinimo + 8, justifyContent: "center", paddingHorizontal: espacio.l, paddingVertical: espacio.s,
          borderRadius: radio.control, borderWidth: 1.5, borderColor: colores.borde, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
        <Text style={{ fontFamily: familia.normal, fontSize: 17, color: valor ? colores.tinta : colores.secundario }}>{valor || vacio}</Text>
      </Pressable>
    </View>
  );
}
