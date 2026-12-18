import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { claveDia, diasDelMes, eventosPorDia, INICIALES_SEMANA, sumarDias, textoDia, textoMes } from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { BannerError, Esqueleto } from "../../componentes/Estados";
import { useTema, familia } from "../../tema";
import { useCalendario } from "./datos";
import { conMayuscula, FilaEvento, fondoDe, Grupo } from "./Piezas";

const MAX_PUNTOS = 3;
const cuantos = (n: number) => (n === 0 ? "sin eventos" : n === 1 ? "1 evento" : `${n} eventos`);

function Puntos({ eventos }: { eventos: Evento[] }) {
  const { colores } = useTema();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, height: 14 }}>
      {eventos.slice(0, MAX_PUNTOS).map((e) => (
        <View key={`${e.id}-${e.inicio}`} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: fondoDe(e.color, colores) }} />
      ))}
      {eventos.length > MAX_PUNTOS ? (
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: familia.seminegrita, fontSize: 11, color: colores.secundario }}>+{eventos.length - MAX_PUNTOS}</Text>
      ) : null}
    </View>
  );
}

/** Cuadrícula del mes con un punto por evento; abajo, lo del día elegido. Igual que en web. */
export function VistaMes({ familiaId, yo, personas, hoy }: { familiaId: string; yo: string; personas: Map<string, Persona>; hoy: Date }) {
  const { colores } = useTema();
  const [dia, setDia] = useState(hoy);
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const dias = diasDelMes(mes);
  const desde = dias[0]!;
  const hasta = sumarDias(dias[dias.length - 1]!, 1);
  const { eventos, error, recargar } = useCalendario(familiaId, desde.getTime(), hasta.getTime());
  const porDia = eventosPorDia(eventos ?? [], { desde, hasta });
  const delDia = porDia.get(claveDia(dia)) ?? [];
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
        justifyContent: "center", borderRadius: radio.control, backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: tamanoTexto, color: colores.marcaTexto }}>{texto}</Text>
    </Pressable>
  );

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {boton("‹", "Mes anterior", () => mover(-1), 24)}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite"
          style={{ flex: 1, textAlign: "center", fontFamily: familia.negrita, fontSize: 18, color: colores.tinta }}>{conMayuscula(textoMes(mes))}</Text>
        {boton("›", "Mes siguiente", () => mover(1), 24)}
        {boton("Hoy", "Ir a hoy", () => elegir(hoy), 16)}
      </View>
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      {/* Usa parte del margen de la pantalla para que cada día mida 44 o más también en teléfonos angostos. */}
      <View style={{ marginHorizontal: -20 }}>
        <View style={{ flexDirection: "row" }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {INICIALES_SEMANA.map((inicial, i) => (
            <Text key={i} style={{ flex: 1, textAlign: "center", paddingBottom: espacio.s, fontFamily: familia.seminegrita, fontSize: 14, color: colores.secundario }}>{inicial}</Text>
          ))}
        </View>
        {semanas.map((semana) => (
          <View key={claveDia(semana[0]!)} style={{ flexDirection: "row" }}>
            {semana.map((d) => {
              const clave = claveDia(d);
              const suyos = porDia.get(clave) ?? [];
              const elegido = clave === claveDia(dia);
              const esHoy = clave === claveDia(hoy);
              return (
                <Pressable key={clave} accessibilityRole="button" accessibilityState={{ selected: elegido }}
                  accessibilityLabel={`${esHoy ? "Hoy, " : ""}${textoDia(d, hoy)}${eventos ? `, ${cuantos(suyos.length)}` : ""}`} onPress={() => elegir(d)}
                  style={{ flex: 1, alignItems: "center", gap: 2, minHeight: 60, paddingVertical: 6, borderRadius: radio.control, borderWidth: 2,
                    borderColor: elegido ? colores.marcaTexto : "transparent", backgroundColor: elegido ? colores.azulClaro : "transparent" }}>
                  <View style={{ minWidth: 28, minHeight: 28, borderRadius: 14, alignItems: "center", justifyContent: "center",
                    backgroundColor: esHoy ? colores.marca : "transparent" }}>
                    <Text maxFontSizeMultiplier={1.4} style={{ fontFamily: esHoy || elegido ? familia.negrita : familia.normal, fontSize: 16,
                      color: esHoy ? colores.sobreMarca : d.getMonth() === mes.getMonth() ? colores.tinta : colores.secundario }}>{d.getDate()}</Text>
                  </View>
                  <Puntos eventos={suyos} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Grupo titulo={textoDia(dia, hoy)}>
        {eventos === null ? (error ? null : <Esqueleto filas={1} etiqueta="Cargando el calendario" />)
          : delDia.length ? (
            <View style={{ gap: espacio.s }}>
              {delDia.map((e) => (
                <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} alPresionar={() => router.push(`/calendario/${e.id}` as Href)} />
              ))}
            </View>
          ) : <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>No hay nada este día.</Text>}
      </Grupo>
    </>
  );
}
