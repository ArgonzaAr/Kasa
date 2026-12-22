import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { espacio, tamano } from "@kasa/compartido/tokens";
import { useTema, familia } from "../tema";
import { AvataresFamilia } from "./AvataresFamilia";
import { useFamilia } from "../datos/familia";

interface Props {
  titulo: string;
  subtitulo?: string;
  /** Texto chico arriba del título (prototipo, SPEC 14). En las pestañas, el nombre de la familia. */
  antetitulo?: string;
  atras?: boolean;
  /** Dentro de una pestaña: la barra inferior ya respeta el borde de abajo. */
  enPestana?: boolean;
  /** Deslizar hacia abajo para refrescar; `activo` mientras se lee. */
  refrescar?: { activo: boolean; alRefrescar: () => void };
  children: ReactNode;
}

/** Pantalla de formulario: título, contenido desplazable y teclado que no tapa campos. */
export function Pantalla({ titulo, subtitulo, antetitulo, atras = true, enPestana = false, refrescar, children }: Props) {
  const { colores } = useTema();
  // La raíz de una pestaña lleva el encabezado del prototipo: antetítulo, título de 30 y los
  // avatares de la familia a la derecha.
  const raiz = enPestana && !atras;
  const { familia: miFamilia } = useFamilia();
  antetitulo ??= raiz ? miFamilia?.nombre : undefined;
  return (
    <SafeAreaView edges={enPestana ? ["top", "left", "right"] : undefined} style={{ flex: 1, backgroundColor: colores.fondo }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: espacio.xl, gap: espacio.xl }} keyboardShouldPersistTaps="handled"
          refreshControl={refrescar ? (
            <RefreshControl refreshing={refrescar.activo} onRefresh={refrescar.alRefrescar}
              tintColor={colores.marcaTexto} colors={[colores.marcaTexto]} progressBackgroundColor={colores.superficie} />
          ) : undefined}>
          {atras && router.canGoBack() ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Regresar"
              onPress={() => router.back()}
              hitSlop={8}
              style={{ minHeight: tamano.toqueMinimo, justifyContent: "center", alignSelf: "flex-start" }}
            >
              <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>‹ Regresar</Text>
            </Pressable>
          ) : null}
          {titulo ? <View style={{ gap: espacio.s }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: espacio.m }}>
              <View style={{ flex: 1, gap: 2 }}>
                {antetitulo ? <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>{antetitulo}</Text> : null}
                <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 30, color: colores.tinta, letterSpacing: -0.9 }}>
                  {titulo}
                </Text>
              </View>
              {raiz ? <AvataresFamilia /> : null}
            </View>
            {subtitulo ? (
              <Text style={{ fontFamily: familia.normal, fontSize: 17, lineHeight: 24, color: colores.secundario }}>{subtitulo}</Text>
            ) : null}
          </View> : null}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Aviso de error en el formulario: mensaje claro, sin perder lo escrito. */
export function AvisoError({ mensaje }: { mensaje: string | null }) {
  const { colores } = useTema();
  if (!mensaje) return null;
  return (
    <View accessibilityLiveRegion="assertive" style={{ backgroundColor: colores.errorFondo, borderRadius: 14, padding: espacio.l }}>
      <Text style={{ fontFamily: familia.medio, fontSize: 15, color: colores.error }}>{mensaje}</Text>
    </View>
  );
}

export function Enlace({ texto, alPresionar }: { texto: string; alPresionar: () => void }) {
  const { colores } = useTema();
  return (
    <Pressable accessibilityRole="link" onPress={alPresionar} hitSlop={8}
      style={{ minHeight: tamano.toqueMinimo, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{texto}</Text>
    </Pressable>
  );
}
