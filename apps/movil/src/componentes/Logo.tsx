import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTema, familia } from "../tema";

/** Logo: la palabra "Kasa" bajo un techo de dos aguas, todo en el azul de marca. */
export function Logo({ tamano = 56 }: { tamano?: number }) {
  const { colores } = useTema();
  const ancho = tamano * 2.3;
  const alto = tamano * 0.55;
  const grosor = tamano * 0.11;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Kasa" style={{ alignItems: "center" }}>
      <Svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`}>
        <Path
          d={`M ${grosor} ${alto - grosor / 2} L ${ancho / 2} ${grosor / 2} L ${ancho - grosor} ${alto - grosor / 2}`}
          stroke={colores.marcaTexto}
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
      <Text
        style={{
          fontFamily: familia.negrita,
          fontSize: tamano,
          lineHeight: tamano * 1.05,
          letterSpacing: -tamano * 0.06,
          color: colores.marcaTexto,
          marginTop: -tamano * 0.04,
        }}
      >
        Kasa
      </Text>
    </View>
  );
}
