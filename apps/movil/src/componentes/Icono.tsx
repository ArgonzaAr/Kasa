import Svg, { Path } from "react-native-svg";
import { ICONOS, type NombreIcono } from "@kasa/compartido/navegacion";

/** Ícono de línea decorativo: el nombre accesible lo pone el botón o el texto que lo acompaña. */
export function Icono({ nombre, color, tamano = 24, grosor = 2 }: { nombre: NombreIcono; color: string; tamano?: number; grosor?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" accessible={false} importantForAccessibility="no-hide-descendants">
      <Path d={ICONOS[nombre]} stroke={color} strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
