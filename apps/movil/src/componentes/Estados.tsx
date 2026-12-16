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

/** Vacío: una frase y una acción. `aviso` es una etiqueta corta, por ejemplo "Llega pronto". */
export function EstadoVacio({ icono, titulo, texto, accion, aviso }:
  { icono?: NombreIcono; titulo: string; texto?: string; accion?: Accion; aviso?: string }) {
  const { colores } = useTema();
  return (
    <View style={{ alignItems: "center", gap: espacio.m, paddingVertical: 40, paddingHorizontal: espacio.xl,
      borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
      {icono ? (
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colores.azulClaro, alignItems: "center", justifyContent: "center" }}>
          <Icono nombre={icono} color={colores.marcaTexto} tamano={32} />
        </View>
      ) : null}
      {aviso ? (
        <View style={{ paddingHorizontal: espacio.m, paddingVertical: espacio.xs, borderRadius: radio.completo, borderWidth: 1.5, borderColor: colores.borde }}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 14, color: colores.marcaTexto }}>{aviso}</Text>
        </View>
      ) : null}
      <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 22, color: colores.tinta, textAlign: "center" }}>{titulo}</Text>
      {texto ? (
        <Text style={{ fontFamily: familia.normal, fontSize: 16, lineHeight: 23, color: colores.secundario, textAlign: "center" }}>{texto}</Text>
      ) : null}
      {accion ? (
        <Pressable accessibilityRole="button" onPress={accion.alPresionar}
          style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 20, marginTop: espacio.xs, borderRadius: radio.control, borderWidth: 1.5,
            borderColor: colores.borde, backgroundColor: pressed ? colores.azulClaro : colores.fondo, justifyContent: "center" })}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{accion.texto}</Text>
        </Pressable>
      ) : null}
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
