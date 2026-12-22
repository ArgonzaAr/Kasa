import { useCallback, useState } from "react";
import { AccessibilityInfo, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import {
  claveDia, esAdulto, filtrarGastos, gastosPorDia, hayFiltros, mesDe, nombrePersona, SIN_FILTROS, sumarMeses, textoFechaGasto, textoMesGastos,
  type FiltroGastos, type Rol,
} from "@kasa/compartido/dominio";
import { Boton } from "../../../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../../../componentes/Estados";
import { Pantalla } from "../../../../componentes/Pantalla";
import { useFamilia } from "../../../../datos/familia";
import { useSesion } from "../../../../datos/sesion";
import { useTema, familia as fuente } from "../../../../tema";
import { useHoy } from "../../../../secciones/calendario/datos";
import { conMayuscula, Grupo } from "../../../../secciones/calendario/Piezas";
import { tomarAviso, useGastosDelMes } from "../../../../secciones/finanzas/datos";
import { ControlFinanzas } from "../../../../secciones/finanzas/ControlFinanzas";
import { FilaGasto, FiltrosGastos, ResumenMes } from "../../../../secciones/finanzas/Piezas";
import { TarjetaCuentas } from "../../../../secciones/cuentas/Pantallas";
import { TarjetaPorPagar } from "../../../../secciones/por-pagar/Pantallas";
import { TarjetaMenores, TuDinero } from "../../../../secciones/menores/Pantallas";
import { TarjetaSaldos } from "../../../../secciones/saldos/TarjetaSaldos";

const ir = (ruta: string) => router.push(ruta as Href);

/** Finanzas: los gastos del mes. Un adulto ve los de la casa; un Menor, solo los suyos (lo decide la base). Igual que en web. */
export default function Finanzas() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  if (!sesion || !familia) return null;
  return <Contenido familiaId={familia.id} yo={sesion.user.id} rol={familia.rol} />;
}

function Contenido({ familiaId, yo, rol }: { familiaId: string; yo: string; rol: Rol }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const esteMes = mesDe(claveDia(hoy));
  // Sin elegir, el mes actual: así cambia solo el día 1.
  const [elegido, setElegido] = useState<string | null>(null);
  const mes = elegido ?? esteMes;
  const [filtro, setFiltro] = useState<FiltroGastos>(SIN_FILTROS);
  const [aviso, setAviso] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);
  // Cambia con cada refresco, para que la tarjeta de saldos también lea de nuevo.
  const [vuelta, setVuelta] = useState(0);
  const { leido, error, recargar } = useGastosDelMes(familiaId, mes);
  const adulto = esAdulto(rol);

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
    setVuelta((v) => v + 1);
    if (await recargar()) AccessibilityInfo.announceForAccessibility("Gastos actualizados");
    setActualizando(false);
  }

  const visibles = leido ? filtrarGastos(leido.gastos, filtro) : [];
  const filtrado = hayFiltros(filtro);
  const flecha = (texto: string, etiqueta: string, n: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={() => mover(n)}
      style={({ pressed }) => ({ width: tamano.toqueMinimo, minHeight: tamano.toqueMinimo, alignItems: "center", justifyContent: "center",
        borderRadius: radio.control, backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
      <Text style={{ fontFamily: fuente.seminegrita, fontSize: 24, color: colores.marcaTexto }}>{texto}</Text>
    </Pressable>
  );

  return (
    <Pantalla titulo="Finanzas" atras={false} enPestana refrescar={{ activo: actualizando, alRefrescar: () => void actualizar() }}>
      {adulto ? <ControlFinanzas actual="casa" /> : <TuDinero key={vuelta} yo={yo} familiaId={familiaId} />}
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{aviso}</Text>
        </View>
      ) : null}
      <Boton texto="+ Nuevo gasto" alPresionar={() => ir("/finanzas/nuevo")} />
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {flecha("‹", "Mes anterior", -1)}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite"
          style={{ flex: 1, textAlign: "center", fontFamily: fuente.negrita, fontSize: 18, color: colores.tinta }}>{conMayuscula(textoMesGastos(mes))}</Text>
        {mes < esteMes ? flecha("›", "Mes siguiente", 1) : <View style={{ width: tamano.toqueMinimo }} />}
      </View>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {leido === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando los gastos" />) : (
        <>
          {leido.gastos.length || filtrado ? (
            <ResumenMes gastos={visibles} categorias={leido.categorias} conCategorias={adulto}
              etiqueta={adulto ? (filtrado ? "Suma con estos filtros" : "Total del mes") : "Tus gastos"} />
          ) : null}
          {adulto ? <TarjetaPorPagar familiaId={familiaId} vuelta={vuelta} /> : null}
          {adulto ? <TarjetaSaldos yo={yo} familiaId={familiaId} vuelta={vuelta} /> : null}
          {adulto ? <TarjetaCuentas familiaId={familiaId} vuelta={vuelta} /> : null}
          {adulto ? <TarjetaMenores key={vuelta} familiaId={familiaId} /> : null}
          {adulto && (leido.gastos.length || filtrado) ? (
            <FiltrosGastos gastos={leido.gastos} categorias={leido.categorias} filtro={filtro} alCambiar={setFiltro}
              nombrar={(id) => nombrePersona(id, yo, leido.personas)} />
          ) : null}
          {visibles.length ? gastosPorDia(visibles).map((d) => (
            <Grupo key={d.fecha} titulo={textoFechaGasto(d.fecha, hoy)}>
              <View style={{ gap: espacio.s }}>
                {d.gastos.map((g) => (
                  <FilaGasto key={g.id} gasto={g} yo={yo} categorias={leido.categorias} personas={leido.personas} alPresionar={() => ir(`/finanzas/${g.id}`)} />
                ))}
              </View>
            </Grupo>
          )) : filtrado ? (
            <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>Ningún gasto de este mes coincide con los filtros.</Text>
          ) : (
            <EstadoVacio icono="finanzas" titulo={`Aún no hay gastos en ${textoMesGastos(mes)}`}
              texto={adulto ? "Registra lo que se paga en casa para saber cuánto llevan." : "Aquí verás lo que gastas y lo que se compra para ti."}
              accion={{ texto: "Registrar gasto", alPresionar: () => ir("/finanzas/nuevo") }} />
          )}
        </>
      )}
    </Pantalla>
  );
}
