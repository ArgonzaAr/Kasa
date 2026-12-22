import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import {
  claveDia, diasDelMes, eventosPorDia, INICIALES_SEMANA, pagosPorDia, puntosDelDia, sumarDias, textoDia, textoMes, type CuentaPorPagar,
} from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { BannerError, Esqueleto } from "../../componentes/Estados";
import { useTema, familia } from "../../tema";
import { useCalendario } from "./datos";
import { conMayuscula, FilaEvento, FilaPago, fondoDe } from "./Piezas";

const MAX_PUNTOS = 3;
const cuantos = (n: number) => (n === 0 ? "sin eventos" : n === 1 ? "1 evento" : `${n} eventos`);
const cuantosPagos = (n: number) => (n === 0 ? "" : n === 1 ? ", 1 pago" : `, ${n} pagos`);

/** Un punto por integrante con algo ese día y, si hay pagos, el aro (SPEC 17). En el día elegido, todo en blanco. */
function Puntos({ eventos, pagos, elegido }: { eventos: Evento[]; pagos: number; elegido: boolean }) {
  const { colores } = useTema();
  const puntos = puntosDelDia(eventos);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, height: 8 }}>
      {puntos.slice(0, MAX_PUNTOS).map((p) => (
        <View key={p.duenioId} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: elegido ? colores.sobreMarca : fondoDe(p.color, colores) }} />
      ))}
      {puntos.length > MAX_PUNTOS ? (
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: familia.seminegrita, fontSize: 10, color: elegido ? colores.sobreMarca : colores.secundario }}>
          +{puntos.length - MAX_PUNTOS}
        </Text>
      ) : null}
      {pagos > 0 ? <View style={{ width: 6, height: 6, borderRadius: 3, borderWidth: 1.5, borderColor: elegido ? colores.sobreMarca : colores.azulMedio }} /> : null}
    </View>
  );
}

/**
 * El mes en su tarjeta y, debajo, el detalle del día elegido (SPEC 17): un punto por
 * integrante y, para adultos, el aro de los pagos. `pagos` es null para quien no los ve. Igual que en web.
 */
export function VistaMes({ familiaId, yo, personas, hoy, pagos }:
  { familiaId: string; yo: string; personas: Map<string, Persona>; hoy: Date; pagos: CuentaPorPagar[] | null }) {
  const { colores } = useTema();
  const [dia, setDia] = useState(hoy);
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const dias = diasDelMes(mes);
  const desde = dias[0]!;
  const hasta = sumarDias(dias[dias.length - 1]!, 1);
  const { eventos, error, recargar } = useCalendario(familiaId, desde.getTime(), hasta.getTime());
  const porDia = eventosPorDia(eventos ?? [], { desde, hasta });
  const pagosDe = pagosPorDia(pagos ?? []);
  const delDia = porDia.get(claveDia(dia)) ?? [];
  const pagosDelDia = pagosDe.get(claveDia(dia)) ?? [];
  const hoyClave = claveDia(hoy);
  const semanas = Array.from({ length: dias.length / 7 }, (_, i) => dias.slice(i * 7, i * 7 + 7));

  function elegir(d: Date) {
    setDia(d);
    setMes(new Date(d.getFullYear(), d.getMonth(), 1));
  }
  function mover(n: number) {
    const destino = new Date(mes.getFullYear(), mes.getMonth() + n, 1);
    const esEsteMes = destino.getFullYear() === hoy.getFullYear() && destino.getMonth() === hoy.getMonth();
    elegir(esEsteMes ? hoy : destino);
  }
  const boton = (texto: string, etiqueta: string, alPresionar: () => void, tamanoTexto: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={alPresionar}
      style={({ pressed }) => ({ minWidth: tamano.toqueMinimo, minHeight: tamano.toqueMinimo, paddingHorizontal: espacio.s, alignItems: "center",
        justifyContent: "center", borderRadius: radio.segmento, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: tamanoTexto, color: colores.tinta }}>{texto}</Text>
    </Pressable>
  );
  const punto = (color: string, aro = false) => (
    <View style={{ width: 10, height: 10, borderRadius: 5, ...(aro ? { borderWidth: 2, borderColor: color } : { backgroundColor: color }) }} />
  );

  return (
    <>
      {/* La tarjeta usa parte del margen de la pantalla para que cada día mida 44 o más también en teléfonos angostos. */}
      <View style={{ marginHorizontal: -12, gap: espacio.s, paddingTop: 14, paddingBottom: 10, paddingHorizontal: 6,
        borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.seccionGrande }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: espacio.xs, paddingHorizontal: 6 }}>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite"
            style={{ flex: 1, fontFamily: familia.negrita, fontSize: 19, color: colores.tinta }}>{conMayuscula(textoMes(mes))}</Text>
          {boton("‹", "Mes anterior", () => mover(-1), 20)}
          {boton("›", "Mes siguiente", () => mover(1), 20)}
          {boton("Hoy", "Ir a hoy", () => elegir(hoy), 15)}
        </View>
        {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
        <View style={{ flexDirection: "row" }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {INICIALES_SEMANA.map((inicial, i) => (
            <Text key={i} style={{ flex: 1, textAlign: "center", fontFamily: familia.seminegrita, fontSize: 13, color: colores.secundario }}>{inicial}</Text>
          ))}
        </View>
        <View style={{ gap: 2 }}>
          {semanas.map((semana) => (
            <View key={claveDia(semana[0]!)} style={{ flexDirection: "row" }}>
              {semana.map((d) => {
                const clave = claveDia(d);
                const suyos = porDia.get(clave) ?? [];
                const susPagos = pagosDe.get(clave)?.length ?? 0;
                const elegido = clave === claveDia(dia);
                const esHoy = clave === hoyClave;
                return (
                  <View key={clave} style={{ flex: 1, alignItems: "center" }}>
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: elegido }}
                      accessibilityLabel={`${esHoy ? "Hoy, " : ""}${textoDia(d, hoy)}${eventos ? `, ${cuantos(suyos.length)}${cuantosPagos(susPagos)}` : ""}`}
                      onPress={() => elegir(d)}
                      style={{ width: "100%", maxWidth: 52, minWidth: tamano.toqueMinimo, height: 52, alignItems: "center", justifyContent: "center", gap: 3,
                        borderRadius: 15, backgroundColor: elegido ? colores.marca : esHoy ? colores.azulClaro : "transparent" }}>
                      <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: elegido || esHoy ? familia.negrita : familia.normal, fontSize: 16,
                        color: elegido ? colores.sobreMarca : esHoy ? colores.marcaTexto : d.getMonth() === mes.getMonth() ? colores.tinta : colores.secundario }}>
                        {d.getDate()}
                      </Text>
                      <Puntos eventos={suyos} pagos={susPagos} elegido={elegido} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: espacio.l, rowGap: espacio.xs }} accessibilityLabel="Colores">
        {[...personas].map(([id, p]) => (
          <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {punto(fondoDe(p.color, colores))}
            <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{id === yo ? "Tú" : p.nombre}</Text>
          </View>
        ))}
        {pagos ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {punto(colores.azulMedio, true)}
            <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>Pagos</Text>
          </View>
        ) : null}
      </View>
      <View style={{ gap: espacio.m }}>
        <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 21, letterSpacing: -0.4, color: colores.tinta }}>
          {conMayuscula(`${dia.getTime() === hoy.getTime() ? "Hoy, " : ""}${textoDia(dia, hoy)}`)}
        </Text>
        {eventos === null ? (error ? null : <Esqueleto filas={1} etiqueta="Cargando el calendario" />)
          : delDia.length || pagosDelDia.length ? (
            <View style={{ gap: espacio.s }}>
              {delDia.map((e) => (
                <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} conHora
                  alPresionar={() => router.push(`/calendario/${e.id}` as Href)} />
              ))}
              {pagosDelDia.map((p) => (
                <FilaPago key={p.id} cuenta={p} hoy={hoyClave} alPresionar={() => router.push(`/finanzas/por-pagar/${p.id}` as Href)} />
              ))}
            </View>
          ) : <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>Día libre. Toca + si quieres agendar algo.</Text>}
      </View>
    </>
  );
}
