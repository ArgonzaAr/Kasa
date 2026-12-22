import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Icono } from "./Icono";
import { useTema, familia } from "../tema";

/**
 * Hoja inferior (componentes base): sube desde abajo sobre un fondo oscurecido. Se cierra
 * con el botón Cerrar, al tocar fuera o con el botón atrás de Android. Sirve para acciones
 * y formularios cortos.
 */
export function HojaInferior({ abierta, alCerrar, titulo, descripcion, children }:
  { abierta: boolean; alCerrar: () => void; titulo: string; descripcion?: string; children: ReactNode }) {
  const { colores } = useTema();
  const margen = useSafeAreaInsets();
  return (
    <Modal visible={abierta} transparent animationType="slide" onRequestClose={alCerrar} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        {/* Tocar fuera cierra; para lectores de pantalla está el botón Cerrar. */}
        <Pressable onPress={alCerrar} importantForAccessibility="no" accessibilityElementsHidden
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(11, 37, 64, 0.45)" }} />
        <View accessibilityViewIsModal
          style={{ maxHeight: "88%", backgroundColor: colores.fondo, borderTopLeftRadius: radio.dialogo, borderTopRightRadius: radio.dialogo,
            paddingHorizontal: espacio.xl, paddingTop: espacio.m, paddingBottom: espacio.xl + margen.bottom, gap: espacio.l }}>
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colores.borde }} />
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: espacio.m }}>
            <View style={{ flex: 1, gap: espacio.xs, paddingTop: espacio.s }}>
              <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 22, color: colores.tinta }}>{titulo}</Text>
              {descripcion ? <Text style={{ fontFamily: familia.normal, fontSize: 16, color: colores.secundario }}>{descripcion}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={alCerrar}
              style={({ pressed }) => ({ width: tamano.toqueMinimo, height: tamano.toqueMinimo, borderRadius: tamano.toqueMinimo / 2,
                alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
              <Icono nombre="cerrar" color={colores.tinta} />
            </Pressable>
          </View>
          {/* Los formularios del + pueden ser largos: se desplazan y el teclado no los tapa. */}
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: espacio.l }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
