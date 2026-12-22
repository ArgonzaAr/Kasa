import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { coloresIntegrante, espacio, radio, tamano, type ColorIntegrante, type Paleta } from "@kasa/compartido/tokens";
import {
  estadoEfectivo, horaDeFila, montoPorPagar, nombreTipoEvento, nombreVisibilidadNota, textoHorario, textoVencimiento, type CuentaPorPagar,
} from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { useTema, familia } from "../../tema";

/** Color del integrante (RN-18); gris si ya no está en la familia. */
export const fondoDe = (color: ColorIntegrante | null, colores: Paleta) => (color ? coloresIntegrante[color].hex : colores.secundario);

export const conMayuscula = (t: string) => t.charAt(0).toLocaleUpperCase("es") + t.slice(1);

/**
 * Un evento en la agenda, en el día elegido o en Inicio. El color siempre va con el nombre de la persona.
 * `paso`: ya terminó; se atenúa y lo dice en texto, no solo con el tono.
 * `conHora`: la hora va en su columna, como en el prototipo (SPEC 17); el detalle solo la repite si es un rango.
 */
export function FilaEvento({ evento, yo, personas, alPresionar, paso = false, conHora = false }:
  { evento: Evento; yo: string; personas: Map<string, Persona>; alPresionar: () => void; paso?: boolean; conHora?: boolean }) {
  const { colores } = useTema();
  const quien = evento.duenioId === yo ? "Tú" : personas.get(evento.duenioId)?.nombre;
  const horaAparte = conHora && (!evento.fin || evento.fin === evento.inicio);
  const partes = [
    horaAparte ? null : textoHorario(evento),
    evento.tipo === "evento" ? null : nombreTipoEvento[evento.tipo],
    evento.visibilidad === "personal" ? nombreVisibilidadNota.personal : null,
    // En un cumpleaños automático el nombre ya está en el título.
    evento.esCumpleaniosAuto ? null : quien,
    paso ? "Ya pasó" : null,
  ].filter(Boolean);
  const abre = !evento.esCumpleaniosAuto;
  return (
    <Pressable accessible accessibilityRole={abre ? "button" : "text"} accessibilityLabel={[evento.titulo, horaAparte ? textoHorario(evento) : null, ...partes].filter(Boolean).join(". ")}
      disabled={!abre} onPress={alPresionar}
      style={({ pressed }) => ({ flexDirection: "row", gap: espacio.m, minHeight: 64, paddingVertical: 10, paddingHorizontal: espacio.m,
        borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      <View style={{ width: 6, borderRadius: 3, backgroundColor: fondoDe(evento.color, colores), opacity: paso ? 0.4 : 1 }} />
      {conHora ? <Hora texto={horaDeFila(evento)} /> : null}
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ fontFamily: paso ? familia.normal : familia.seminegrita, fontSize: 17, color: paso ? colores.secundario : colores.tinta }}>
          {evento.titulo}
        </Text>
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{partes.join(" · ")}</Text>
      </View>
    </Pressable>
  );
}

function Hora({ texto }: { texto: string }) {
  const { colores } = useTema();
  return (
    <Text style={{ width: 52, alignSelf: "center", fontFamily: familia.negrita, fontSize: 16, color: colores.marcaTexto, fontVariant: ["tabular-nums"] }}>
      {texto}
    </Text>
  );
}

/** Una cuenta por pagar en el día de su fecha límite (SPEC 17): franja de aro, monto y vencimiento; abre la cuenta. Igual que en web. */
export function FilaPago({ cuenta, hoy, alPresionar }: { cuenta: CuentaPorPagar; hoy: string; alPresionar: () => void }) {
  const { colores } = useTema();
  const detalle = [montoPorPagar(cuenta), estadoEfectivo(cuenta, hoy) === "vencida" ? "Vencida" : null, textoVencimiento(cuenta, hoy)].filter(Boolean).join(" · ");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Pago: ${cuenta.nombre}. ${detalle}`} onPress={alPresionar}
      style={({ pressed }) => ({ flexDirection: "row", gap: espacio.m, minHeight: 64, paddingVertical: 10, paddingHorizontal: espacio.m,
        borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      <View style={{ width: 6, borderRadius: 3, borderWidth: 1.5, borderColor: colores.azulMedio }} />
      <Hora texto="Pago" />
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{cuenta.nombre}</Text>
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{detalle}</Text>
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
