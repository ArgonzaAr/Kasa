import { ActivityIndicator, Pressable, Text } from "react-native";
import { radio, tamano } from "@kasa/compartido/tokens";
import { useTema, familia } from "../tema";

interface Props {
  texto: string;
  alPresionar?: () => void;
  variante?: "principal" | "secundario";
  cargando?: boolean;
  deshabilitado?: boolean;
}

/**
 * Botón del prototipo (SPEC 14): principal de 56 con radio 18; secundario de 48 con radio 16,
 * borde y texto de marca. Deshabilitado, en gris como "Sin monto".
 */
export function Boton({ texto, alPresionar, variante = "principal", cargando, deshabilitado }: Props) {
  const { colores } = useTema();
  const principal = variante === "principal";
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      disabled={inactivo}
      onPress={alPresionar}
      style={({ pressed }) => ({
        height: principal ? tamano.botonPrincipal : tamano.botonSecundario,
        borderRadius: principal ? radio.boton : radio.campo,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "stretch",
        opacity: deshabilitado && !principal ? 0.5 : 1,
        backgroundColor: principal
          ? (deshabilitado ? colores.borde : pressed ? colores.marcaPresionada : colores.marca)
          : pressed ? colores.azulClaro : "transparent",
        borderWidth: principal ? 0 : 1.5,
        borderColor: colores.borde,
      })}
    >
      {cargando ? (
        <ActivityIndicator color={principal ? colores.sobreMarca : colores.marcaTexto} />
      ) : (
        <Text style={{ fontFamily: familia.seminegrita, fontSize: principal ? 17 : 16,
          color: principal ? (deshabilitado ? colores.secundario : colores.sobreMarca) : colores.marcaTexto }}>
          {texto}
        </Text>
      )}
    </Pressable>
  );
}
