import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  avisoPagoDeMas, borradorLiquidacion, claveDia, personasParaPagar, validarLiquidacion, type BorradorLiquidacion,
} from "@kasa/compartido/dominio";
import { crearLiquidacion, nuevoId } from "@kasa/compartido/datos";
import { espacio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { Campo } from "../../componentes/Campo";
import { BannerError, Esqueleto } from "../../componentes/Estados";
import { AvisoError, Pantalla } from "../../componentes/Pantalla";
import { supabase } from "../../datos/supabase";
import { useTema, familia as fuente } from "../../tema";
import { SelectorMomento } from "../calendario/SelectorMomento";
import { Elegir } from "../finanzas/Piezas";
import { dejarAviso, irASaldos, useAdulto, useSaldos, type SaldosLeidos } from "./datos";

/** Registrar un pago entre dos personas (RF-39). Desde Registrar pago viene lleno con el saldo de ese par. Igual que en web. */
export function NuevaLiquidacion() {
  const adulto = useAdulto();
  const { paga, recibe } = useLocalSearchParams<{ paga?: string; recibe?: string }>();
  return (
    <Pantalla titulo="Registrar pago" enPestana>
      {adulto ? <Cargar key={`${adulto.yo}-${paga}-${recibe}`} {...adulto} paga={paga ?? null} recibe={recibe ?? null} /> : null}
    </Pantalla>
  );
}

function Cargar({ yo, familiaId, paga, recibe }: { yo: string; familiaId: string; paga: string | null; recibe: string | null }) {
  const { leido, error, recargar } = useSaldos(familiaId);
  if (leido) return <Formulario yo={yo} familiaId={familiaId} leido={leido} paga={paga} recibe={recibe} />;
  return error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando el formulario" />;
}

function Formulario({ yo, familiaId, leido, paga, recibe }:
  { yo: string; familiaId: string; leido: SaldosLeidos; paga: string | null; recibe: string | null }) {
  const { colores } = useTema();
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el pago ni el aviso.
  const [id] = useState(nuevoId);
  const [campos, setCampos] = useState<BorradorLiquidacion>(() => {
    const saldo = leido.saldos.find((x) => x.debeId === paga && x.acreedorId === recibe) ?? null;
    return borradorLiquidacion({ yo, hoy: claveDia(new Date()), saldo });
  });
  const [mas, setMas] = useState(false);
  const [fechaElegida, setFechaElegida] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (x: Partial<BorradorLiquidacion>) => setCampos((prev) => ({ ...prev, ...x }));

  const personas = personasParaPagar(leido.adultos, leido.saldos, leido.personas, yo).map((p) => ({ valor: p.id, texto: p.id === yo ? "Yo" : p.nombre }));
  const deMas = avisoPagoDeMas({ saldos: leido.saldos, borrador: campos, yo, personas: leido.personas });

  async function guardar() {
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const problema = validarLiquidacion(borrador, hoy);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await crearLiquidacion(supabase, { id, familiaId, borrador, hoy });
      dejarAviso("Pago registrado");
      irASaldos();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  const fecha = fechaElegida ? campos.fecha : claveDia(new Date());
  return (
    <View style={{ gap: espacio.l }}>
      <Elegir etiqueta="Quién pagó" valor={campos.pagaId} opciones={personas} alCambiar={(pagaId) => cambiar({ pagaId })} />
      <Elegir etiqueta="A quién" valor={campos.recibeId} opciones={personas} alCambiar={(recibeId) => cambiar({ recibeId })} />
      <Campo etiqueta="Monto" keyboardType="decimal-pad" placeholder="0.00" value={campos.monto} onChangeText={(monto) => cambiar({ monto })} />
      {deMas ? (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: fuente.normal, fontSize: 15, lineHeight: 22, color: colores.secundario }}>{deMas}</Text>
      ) : null}

      <Pressable accessibilityRole="button" accessibilityState={{ expanded: mas }} onPress={() => setMas(!mas)} hitSlop={8}
        style={{ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{mas ? "Menos opciones" : "Más opciones"}</Text>
      </Pressable>
      {mas ? (
        <View style={{ flexDirection: "row" }}>
          <SelectorMomento etiqueta="Fecha" modo="fecha" valor={fecha} sugerido={fecha} maximo={new Date()}
            alCambiar={(elegida) => {
              setFechaElegida(true);
              cambiar({ fecha: elegida });
            }} />
        </View>
      ) : null}

      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Registrar pago" alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={irASaldos} deshabilitado={guardando} />
      </View>
    </View>
  );
}
