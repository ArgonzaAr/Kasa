import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { claveDia, mesPersonalDe, moverMesPersonal, movimientosPorDia, textoFechaMovimiento, textoMesPersonal } from "@kasa/compartido/dominio";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../componentes/Estados";
import { Pantalla } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";
import { useHoy } from "../calendario/datos";
import { conMayuscula, Grupo } from "../calendario/Piezas";
import { tomarAviso, useMiId, useMovimientosDelMes } from "./datos";
import { FilaMovimiento } from "./FilaMovimiento";
import { ResumenPersonal } from "./ResumenPersonal";

/** Mis finanzas: lo que entró y salió en el mes. Solo las ve su dueño (RN-06). Igual que en web. */
export function VerPersonales() {
  const yo = useMiId();
  return (
    <Pantalla titulo="Mis finanzas" subtitulo="Solo tú ves esto." atras={false} enPestana>
      {yo ? <Contenido key={yo} yo={yo} /> : null}
    </Pantalla>
  );
}

// TODO(SPEC 13, paso 7): deslizar para refrescar con `recargar`, como lo deje la SPEC 07 en Pantalla.
function Contenido({ yo }: { yo: string }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const esteMes = mesPersonalDe(claveDia(hoy));
  // Sin elegir, el mes actual: así cambia solo el día 1.
  const [elegido, setElegido] = useState<string | null>(null);
  const mes = elegido ?? esteMes;
  const [aviso, setAviso] = useState<string | null>(null);
  const { movimientos, error, recargar } = useMovimientosDelMes(yo, mes);
  const registrar = () => router.push("/finanzas/personal/nuevo" as Href);

  // Aviso temporal al volver de guardar o borrar.
  useFocusEffect(useCallback(() => {
    const a = tomarAviso();
    if (!a) return;
    setAviso(a);
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, []));

  function mover(n: number) {
    const destino = moverMesPersonal(mes, n);
    setElegido(destino >= esteMes ? null : destino);
  }
  const flecha = (texto: string, nombre: string, n: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={nombre} onPress={() => mover(n)}
      style={({ pressed }) => ({ width: tamano.toqueMinimo, height: tamano.toqueMinimo, alignItems: "center", justifyContent: "center",
        borderRadius: radio.control, backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 24, color: colores.marcaTexto }}>{texto}</Text>
    </Pressable>
  );

  return (
    <>
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.azulClaro, borderRadius: radio.control, padding: espacio.m }}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{aviso}</Text>
        </View>
      ) : null}
      <Boton texto="+ Registrar" alPresionar={registrar} />
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {flecha("‹", "Mes anterior", -1)}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite"
          style={{ flex: 1, textAlign: "center", fontFamily: familia.negrita, fontSize: 18, color: colores.tinta }}>
          {conMayuscula(textoMesPersonal(mes))}
        </Text>
        {mes < esteMes ? flecha("›", "Mes siguiente", 1) : <View style={{ width: tamano.toqueMinimo }} />}
      </View>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {movimientos === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando tus movimientos" />)
        : movimientos.length ? (
          <>
            <ResumenPersonal movimientos={movimientos} />
            {movimientosPorDia(movimientos).map((d) => (
              <Grupo key={d.fecha} titulo={textoFechaMovimiento(d.fecha, hoy)}>
                {d.movimientos.map((m) => (
                  <FilaMovimiento key={m.id} movimiento={m} alPresionar={() => router.push(`/finanzas/personal/${m.id}` as Href)} />
                ))}
              </Grupo>
            ))}
          </>
        ) : (
          <EstadoVacio icono="finanzas" titulo={`Aún no tienes movimientos en ${textoMesPersonal(mes)}`}
            texto="Anota lo que ganas y lo que gastas para saber cuánto te queda. Nadie más lo ve."
            accion={{ texto: "Registrar", alPresionar: registrar }} />
        )}
    </>
  );
}
