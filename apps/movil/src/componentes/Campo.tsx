import { useState } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { useTema, familia } from "../tema";

interface Props extends Omit<TextInputProps, "style"> {
  etiqueta: string;
  ayuda?: string;
  error?: string | null;
  /** La etiqueta solo para lectores de pantalla, cuando el campo ya se explica a la vista. */
  ocultarEtiqueta?: boolean;
}

/** Campo de texto con etiqueta visible, ayuda y error (componentes base). */
export function Campo({ etiqueta, ayuda, error, ocultarEtiqueta, ...resto }: Props) {
  const { colores } = useTema();
  const [enfocado, setEnfocado] = useState(false);
  const borde = error ? colores.error : enfocado ? colores.marcaTexto : colores.borde;
  return (
    <View style={{ gap: espacio.xs }}>
      {/* La etiqueta sigue en accessibilityLabel aunque no se vea (SPEC 18). */}
      {ocultarEtiqueta ? null : <Text style={{ fontFamily: familia.seminegrita, fontSize: 14, color: colores.tinta }}>{etiqueta}</Text>}
      <TextInput
        accessibilityLabel={etiqueta}
        accessibilityHint={error ?? ayuda}
        placeholderTextColor={colores.secundario}
        onFocus={() => setEnfocado(true)}
        onBlur={() => setEnfocado(false)}
        style={{
          minHeight: tamano.campo,
          borderRadius: radio.campo,
          // Enfocado o con error, borde de 2 (prototipo, SPEC 14).
          borderWidth: error || enfocado ? 2 : 1.5,
          borderColor: borde,
          backgroundColor: colores.superficie,
          paddingHorizontal: espacio.l,
          fontFamily: familia.normal,
          fontSize: 16,
          color: colores.tinta,
        }}
        {...resto}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: familia.medio, fontSize: 14, color: colores.error }}>
          {error}
        </Text>
      ) : ayuda ? (
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{ayuda}</Text>
      ) : null}
    </View>
  );
}
