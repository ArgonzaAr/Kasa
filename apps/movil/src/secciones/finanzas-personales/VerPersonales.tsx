import { useCallback, useState } from "react";
import { AccessibilityInfo, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { claveDia, mesDe, sumarMeses, movimientosPorDia, textoFechaGasto, textoMesGastos } from "@kasa/compartido/dominio";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../componentes/Estados";
import { Pantalla } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";
import { useHoy } from "../calendario/datos";
import { conMayuscula, Grupo } from "../calendario/Piezas";
import { ControlFinanzas } from "../finanzas/ControlFinanzas";
import { tomarAviso, useMiId, useMovimientosDelMes } from "./datos";
import { FilaMovimiento } from "./FilaMovimiento";
import { ResumenPersonal } from "./ResumenPersonal";

/** Mis finanzas: lo que entró y salió en el mes. Solo las ve su dueño (RN-06). Igual que en web. */
export function VerPersonales() {
  const yo = useMiId();
  return yo ? <Contenido key={yo} yo={yo} /> : null;
}

function Contenido({ yo }: { yo: string }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const esteMes = mesDe(claveDia(hoy));
  // Sin elegir, el mes actual: así cambia solo el día 1.
  const [elegido, setElegido] = useState<string | null>(null);
  const mes = elegido ?? esteMes;
  const [aviso, setAviso] = useState<string | null>(null);
  const { movimientos, error, recargar } = useMovimientosDelMes(yo, mes);
  const [actualizando, setActualizando] = useState(false);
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
    const destino = sumarMeses(mes, n);
    setElegido(destino >= esteMes ? null : destino);
  }
  async function actualizar() {
    setActualizando(true);
    if (await recargar()) AccessibilityInfo.announceForAccessibility("Movimientos actualizados");
    setActualizando(false);
  }
  const flecha = (texto: string, nombre: string, n: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={nombre} onPress={() => mover(n)}
      style={({ pressed }) => ({ width: tamano.toqueMinimo, minHeight: tamano.toqueMinimo, alignItems: "center", justifyContent: "center",
        borderRadius: radio.control, backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 24, color: colores.marcaTexto }}>{texto}</Text>
    </Pressable>
  );

  return (
    <Pantalla titulo="Finanzas" atras={false} enPestana refrescar={{ activo: actualizando, alRefrescar: () => void actualizar() }}>
      <ControlFinanzas actual="mio" />
      <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>Solo tú ves esto. No cuenta en los gastos de la casa.</Text>
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.fondo }}>{aviso}</Text>
        </View>
      ) : null}
      <Boton texto="+ Registrar" alPresionar={registrar} />
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {flecha("‹", "Mes anterior", -1)}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite"
          style={{ flex: 1, textAlign: "center", fontFamily: familia.negrita, fontSize: 18, color: colores.tinta }}>
          {conMayuscula(textoMesGastos(mes))}
        </Text>
        {mes < esteMes ? flecha("›", "Mes siguiente", 1) : <View style={{ width: tamano.toqueMinimo }} />}
      </View>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {movimientos === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando tus movimientos" />)
        : movimientos.length ? (
          <>
            <ResumenPersonal movimientos={movimientos} />
            {movimientosPorDia(movimientos).map((d) => (
              <Grupo key={d.fecha} titulo={textoFechaGasto(d.fecha, hoy)}>
                {d.movimientos.map((m) => (
                  <FilaMovimiento key={m.id} movimiento={m} alPresionar={() => router.push(`/finanzas/personal/${m.id}` as Href)} />
                ))}
              </Grupo>
            ))}
          </>
        ) : (
          <EstadoVacio icono="finanzas" titulo={`Aún no tienes movimientos en ${textoMesGastos(mes)}`}
            texto="Anota lo que ganas y lo que gastas para saber cuánto te queda. Nadie más lo ve."
            accion={{ texto: "Registrar", alPresionar: registrar }} />
        )}
    </Pantalla>
  );
}
