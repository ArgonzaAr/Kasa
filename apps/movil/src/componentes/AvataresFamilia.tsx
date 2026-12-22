import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router, type Href } from "expo-router";
import { listarIntegrantes, type Integrante } from "@kasa/compartido/datos";
import { tamano } from "@kasa/compartido/tokens";
import { useFamilia } from "../datos/familia";
import { supabase } from "../datos/supabase";
import { useTema } from "../tema";
import { Avatar } from "./Avatar";

/**
 * Los avatares de la familia, encimados, arriba a la derecha de cada pestaña (prototipo,
 * SPEC 14). Abren Mi familia. Hasta cuatro.
 */
export function AvataresFamilia() {
  const { colores } = useTema();
  const { familia } = useFamilia();
  const [integrantes, setIntegrantes] = useState<Integrante[]>([]);
  const familiaId = familia?.id;
  useEffect(() => {
    if (!familiaId) return;
    listarIntegrantes(supabase, familiaId).then(setIntegrantes, () => {});
  }, [familiaId]);
  if (integrantes.length === 0) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Ver mi familia" onPress={() => router.push("/familia" as Href)} hitSlop={6}
      style={{ minHeight: tamano.toqueMinimo, flexDirection: "row", alignItems: "center" }}>
      {integrantes.slice(0, 4).map((i, k) => (
        <View key={i.id} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
          style={{ marginLeft: k === 0 ? 0 : -10, borderRadius: 18, borderWidth: 2, borderColor: colores.fondo }}>
          <Avatar nombre={i.nombre} color={i.color} fotoRuta={i.fotoRuta} tamano={32} />
        </View>
      ))}
    </Pressable>
  );
}
