import { useEffect, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { saldosParaTarjeta, textoSaldo } from "@kasa/compartido/dominio";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { BannerError } from "../../componentes/Estados";
import { useTema, familia as fuente } from "../../tema";
import { useTarjetaSaldos } from "./datos";
import { AMano } from "./VerSaldos";

/**
 * Quién debe a quién en Finanzas (De la casa): hasta tres saldos, los míos primero, y Ver
 * todo. Solo aparece si la familia ya dividió algún gasto o registró algún pago.
 * `vuelta` cambia cuando Finanzas se refresca, para leer de nuevo. Igual que en web.
 */
export function TarjetaSaldos({ yo, familiaId, vuelta }: { yo: string; familiaId: string; vuelta: number }) {
  const { colores } = useTema();
  const { leido, error, recargar } = useTarjetaSaldos(familiaId, true);
  const primera = useRef(vuelta);
  useEffect(() => {
    if (vuelta !== primera.current) void recargar();
  }, [vuelta, recargar]);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!leido || !leido.hay) return null;
  const visibles = saldosParaTarjeta(leido.saldos, yo);
  return (
    <View style={{ gap: espacio.m, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: colores.borde }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m }}>
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Quién debe a quién</Text>
        <Pressable accessibilityRole="link" accessibilityLabel="Ver todo: quién debe a quién" onPress={() => router.push("/finanzas/saldos" as Href)}
          hitSlop={8} style={{ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, justifyContent: "center" }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Ver todo</Text>
        </Pressable>
      </View>
      {visibles.length ? visibles.map((x) => (
        <Text key={`${x.debeId}-${x.acreedorId}`} style={{ fontFamily: fuente.normal, fontSize: 17, color: colores.tinta }}>{textoSaldo(x, yo, leido.personas)}</Text>
      )) : <AMano />}
    </View>
  );
}
