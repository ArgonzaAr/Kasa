import { useCallback, useState } from "react";
import { AccessibilityInfo, Alert, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import {
  confirmacionBorrarLiquidacion, ordenarLiquidaciones, ordenarSaldos, TEXTO_A_MANO, textoFechaGasto, textoLiquidacion, textoRegistro, textoSaldo,
  type Liquidacion, type Saldo,
} from "@kasa/compartido/dominio";
import { borrarLiquidacion, type Persona } from "@kasa/compartido/datos";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { BannerError, Esqueleto } from "../../componentes/Estados";
import { AvisoError, Pantalla } from "../../componentes/Pantalla";
import { supabase } from "../../datos/supabase";
import { useTema, familia as fuente } from "../../tema";
import { useHoy } from "../calendario/datos";
import { tomarAviso, useAdulto, useSaldos } from "./datos";

const ir = (ruta: string) => router.push(ruta as Href);

/** Quién debe a quién (RF-38) y el historial de pagos (RF-39). Solo adultos. Igual que en web. */
export function VerSaldos() {
  const adulto = useAdulto();
  return adulto ? <Contenido key={adulto.yo} {...adulto} /> : null;
}

function Contenido({ yo, familiaId }: { yo: string; familiaId: string }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const { leido, error, recargar } = useSaldos(familiaId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Aviso temporal al volver de registrar un pago.
  useFocusEffect(useCallback(() => {
    const a = tomarAviso();
    if (!a) return;
    setAviso(a);
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, []));

  async function actualizar() {
    setActualizando(true);
    if (await recargar()) AccessibilityInfo.announceForAccessibility("Saldos actualizados");
    setActualizando(false);
  }

  async function borrar(l: Liquidacion) {
    setBorrando(l.id);
    setErrorAccion(null);
    try {
      await borrarLiquidacion(supabase, l.id);
      setAviso("Pago borrado");
    } catch (e) {
      setErrorAccion((e as Error).message);
    } finally {
      await recargar();
      setBorrando(null);
    }
  }
  const confirmarBorrar = (l: Liquidacion) => {
    if (!leido) return;
    // "¿Borrar este pago? Ana le pagó… Con eso, …": el título y el resto (RN-16).
    Alert.alert("¿Borrar este pago?", confirmacionBorrarLiquidacion(l, leido.saldos, yo, leido.personas).replace("¿Borrar este pago? ", ""), [
      { text: "Cancelar", style: "cancel" },
      { text: "Borrar", style: "destructive", onPress: () => void borrar(l) },
    ]);
  };

  const subtitulo = (t: string) => (
    <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>{t}</Text>
  );
  const ayuda = (t: string) => <Text style={{ fontFamily: fuente.normal, fontSize: 15, lineHeight: 22, color: colores.secundario }}>{t}</Text>;

  return (
    <Pantalla titulo="Quién debe a quién" enPestana refrescar={{ activo: actualizando, alRefrescar: () => void actualizar() }}>
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{aviso}</Text>
        </View>
      ) : null}
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {leido === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando quién debe a quién" />) : (
        <>
          <View style={{ gap: espacio.s }}>
            {subtitulo("Saldos")}
            {leido.saldos.length ? ordenarSaldos(leido.saldos, yo).map((x) => (
              <FilaSaldo key={`${x.debeId}-${x.acreedorId}`} saldo={x} yo={yo} personas={leido.personas} actuales={leido.actuales} />
            )) : <AMano />}
            {ayuda("Salen de los gastos divididos y de los pagos entre ustedes. No se editan a mano.")}
          </View>

          <View style={{ gap: espacio.s }}>
            {subtitulo("Historial de pagos")}
            <Boton texto="Registrar pago" alPresionar={() => ir("/finanzas/saldos/nuevo")} />
            <AvisoError mensaje={errorAccion} />
            {leido.pagos.length ? ordenarLiquidaciones(leido.pagos).map((l) => {
              const texto = textoLiquidacion(l, yo, leido.personas);
              const detalle = [textoFechaGasto(l.fecha, hoy), textoRegistro(l.creadoPor, yo, leido.personas)].filter(Boolean).join(". ");
              return (
                <View key={l.id} style={{ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingVertical: 10,
                  paddingHorizontal: espacio.m, borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
                  <View accessible accessibilityLabel={`${texto}. ${detalle}`} style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{texto}</Text>
                    <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{detalle}</Text>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Borrar pago. ${texto}`} disabled={borrando === l.id}
                    accessibilityState={{ disabled: borrando === l.id }} onPress={() => confirmarBorrar(l)}
                    style={({ pressed }) => ({ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, paddingHorizontal: espacio.m,
                      alignItems: "center", justifyContent: "center", borderRadius: radio.control, borderWidth: 1, borderColor: colores.borde,
                      backgroundColor: pressed ? colores.azulClaro : colores.fondo, opacity: borrando === l.id ? 0.6 : 1 })}>
                    <Text style={{ fontFamily: fuente.seminegrita, fontSize: 15, color: colores.error }}>Borrar</Text>
                  </Pressable>
                </View>
              );
            }) : ayuda("Todavía no hay pagos registrados.")}
          </View>
        </>
      )}
    </Pantalla>
  );
}

/** "Están a mano", cuando no hay saldos pendientes. */
export function AMano() {
  const { colores } = useTema();
  return (
    <View style={{ padding: espacio.m, borderRadius: radio.control, backgroundColor: colores.superficie }}>
      <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.tinta }}>{TEXTO_A_MANO}</Text>
    </View>
  );
}

/** "Ana le debe $200.00 a Luis", con Registrar pago, que abre el formulario ya lleno. Igual que en web. */
function FilaSaldo({ saldo, yo, personas, actuales }: { saldo: Saldo; yo: string; personas: Map<string, Persona>; actuales: ReadonlySet<string> }) {
  const { colores } = useTema();
  const texto = textoSaldo(saldo, yo, personas);
  const salieron = [saldo.debeId, saldo.acreedorId].filter((id) => !actuales.has(id)).map((id) => personas.get(id)?.nombre || "Alguien");
  return (
    <View style={{ gap: espacio.s, padding: espacio.m, borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
      <View accessible>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{texto}</Text>
        {salieron.length ? (
          <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{salieron.join(" y ")} ya no está en la familia</Text>
        ) : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Registrar pago. ${texto}`}
        onPress={() => ir(`/finanzas/saldos/nuevo?paga=${saldo.debeId}&recibe=${saldo.acreedorId}`)}
        style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, paddingHorizontal: espacio.l, justifyContent: "center",
          borderRadius: radio.control, backgroundColor: pressed ? colores.marcaPresionada : colores.marca })}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.sobreMarca }}>Registrar pago</Text>
      </Pressable>
    </View>
  );
}
