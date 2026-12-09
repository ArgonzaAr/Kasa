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

/** Botón principal o secundario de 56 de alto (componentes base, Fase 1). */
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
        height: tamano.botonPrincipal,
        borderRadius: radio.control,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "stretch",
        opacity: deshabilitado ? 0.5 : 1,
        backgroundColor: principal ? (pressed ? colores.marcaPresionada : colores.marca) : pressed ? colores.azulClaro : colores.fondo,
        borderWidth: principal ? 0 : 1.5,
        borderColor: colores.borde,
      })}
    >
      {cargando ? (
        <ActivityIndicator color={principal ? colores.sobreMarca : colores.marcaTexto} />
      ) : (
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: principal ? colores.sobreMarca : colores.marcaTexto }}>
          {texto}
        </Text>
      )}
    </Pressable>
  );
}
