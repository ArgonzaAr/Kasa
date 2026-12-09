import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { coloresIntegrante, textoSobreIntegrante, type ColorIntegrante } from "@kasa/compartido/tokens";
import { urlAvatar } from "@kasa/compartido/datos";
import { supabase } from "../datos/supabase";
import { useTema, familia } from "../tema";

interface Props {
  nombre: string;
  color: ColorIntegrante | null;
  fotoRuta?: string | null;
  tamano?: number;
  /** Para mostrar una foto recién elegida antes de subirla. */
  fotoLocal?: string | null;
}

/** Avatar de integrante: foto, o inicial sobre su color. El color nunca va solo (RN-18). */
export function Avatar({ nombre, color, fotoRuta, tamano = 44, fotoLocal }: Props) {
  const { colores } = useTema();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    if (fotoRuta && !fotoLocal) urlAvatar(supabase, fotoRuta).then((u) => vivo && setUrl(u));
    else setUrl(null);
    return () => {
      vivo = false;
    };
  }, [fotoRuta, fotoLocal]);
  const fondo = color ? coloresIntegrante[color].hex : colores.secundario;
  const fuente = fotoLocal ?? url;
  return (
    <View
      accessible
      accessibilityLabel={nombre ? `Foto de ${nombre}` : "Sin foto"}
      style={{ width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: fondo, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
    >
      {fuente ? (
        <Image source={{ uri: fuente }} style={{ width: tamano, height: tamano }} />
      ) : (
        <Text style={{ fontFamily: familia.negrita, fontSize: tamano * 0.42, color: textoSobreIntegrante }}>
          {(nombre.trim()[0] ?? "?").toUpperCase()}
        </Text>
      )}
    </View>
  );
}
