import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, Text, View } from "react-native";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import type { NombreIcono } from "@kasa/compartido/navegacion";
import { Icono } from "./Icono";
import { useTema, familia } from "../tema";

/**
 * Estados que toda pantalla de datos debe cubrir (especificación, sección 5).
 * Mismos nombres y props que en web (`apps/web/src/componentes/Estados.tsx`).
 */

/** Cargando: esqueleto, no ruedita. Late suave salvo que el sistema pida reducir el movimiento. */
export function Esqueleto({ filas = 3, etiqueta = "Cargando" }: { filas?: number; etiqueta?: string }) {
  const { colores } = useTema();
  const opacidad = useRef(new Animated.Value(1)).current;
  const [reducir, setReducir] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducir, () => {});
  }, []);
  useEffect(() => {
    if (reducir) return;
    const latido = Animated.loop(Animated.sequence([
      Animated.timing(opacidad, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      Animated.timing(opacidad, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]));
    latido.start();
    return () => latido.stop();
  }, [reducir, opacidad]);

  const bloque = { backgroundColor: colores.superficie, borderRadius: radio.tarjeta } as const;
  return (
    <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel={etiqueta} accessibilityState={{ busy: true }}
      style={{ gap: espacio.m, opacity: opacidad }}>
      <View style={[bloque, { height: 36, width: "55%", borderRadius: radio.control, marginBottom: espacio.s }]} />
      {Array.from({ length: filas }, (_, i) => <View key={i} style={[bloque, { height: 64 }]} />)}
    </Animated.View>
  );
}

type Accion = { texto: string; alPresionar: () => void };

/**
 * Vacío del prototipo (SPEC 14): borde punteado, título, una frase y una acción como enlace.
 * `aviso` es una etiqueta corta, por ejemplo "Llega pronto". El ícono ya no se dibuja.
 */
export function EstadoVacio({ titulo, texto, accion, aviso }:
  { icono?: NombreIcono; titulo: string; texto?: string; accion?: Accion; aviso?: string }) {
  const { colores } = useTema();
  return (
    <View style={{ alignItems: "flex-start", gap: espacio.s, padding: 20, borderRadius: radio.tarjeta, borderWidth: 1.5, borderStyle: "dashed",
      borderColor: colores.borde }}>
      {aviso ? (
        <View style={{ paddingHorizontal: 10, minHeight: 28, justifyContent: "center", borderRadius: radio.etiqueta, backgroundColor: colores.azulClaro }}>
          <Text style={{ fontFamily: familia.medio, fontSize: 13, color: colores.marcaTexto }}>{aviso}</Text>
        </View>
      ) : null}
      <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 17, color: colores.tinta }}>{titulo}</Text>
      {texto ? <Text style={{ fontFamily: familia.normal, fontSize: 15, lineHeight: 21, color: colores.secundario }}>{texto}</Text> : null}
      {accion ? (
        <Pressable accessibilityRole="button" onPress={accion.alPresionar} hitSlop={6} style={{ minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{accion.texto}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Aviso temporal del prototipo (SPEC 14): oscuro, con el texto en blanco. */
export function AvisoTemporal({ texto }: { texto: string | null }) {
  const { colores } = useTema();
  if (!texto) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ minHeight: 52, justifyContent: "center", paddingHorizontal: 18, borderRadius: 16, backgroundColor: colores.tinta }}>
      <Text style={{ fontFamily: familia.medio, fontSize: 15, color: colores.fondo }}>{texto}</Text>
    </View>
  );
}

/** Error: mensaje claro y botón Reintentar. No borra nada de lo escrito: solo vuelve a pedir los datos. */
export function BannerError({ mensaje, alReintentar }: { mensaje: string; alReintentar?: () => void }) {
  const { colores } = useTema();
  return (
    <View accessibilityLiveRegion="assertive" accessibilityRole="alert"
      style={{ backgroundColor: colores.errorFondo, borderRadius: radio.control, padding: espacio.l, gap: espacio.m }}>
      <Text style={{ fontFamily: familia.medio, fontSize: 15, color: colores.error }}>{mensaje}</Text>
      {alReintentar ? (
        <Pressable accessibilityRole="button" onPress={alReintentar} hitSlop={4}
          style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: espacio.s, minHeight: tamano.toqueMinimo,
            paddingHorizontal: espacio.l, borderRadius: radio.control, borderWidth: 1.5, borderColor: colores.error }}>
          <Icono nombre="reintentar" color={colores.error} tamano={20} />
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.error }}>Reintentar</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
