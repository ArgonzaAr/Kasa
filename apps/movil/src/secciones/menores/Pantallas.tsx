import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams, type Href } from "expo-router";
import {
  claveDia, confirmacionBorrarAsignacion, CONCEPTOS_DINERO, dineroNuevo, esAdulto, historialMenor, LARGO_CONCEPTO, nombrePersona, textoFechaGasto,
  textoMovimientoMenor, textoSaldoMenor, validarDinero, type Asignacion, type BorradorDinero, type Categoria, type DineroMenor, type Gasto,
  type MovimientoMenor,
} from "@kasa/compartido/dominio";
import {
  borrarAsignacion, darDinero, leerDineroMenor, listarAsignaciones, listarCategorias, listarGastosDelMenor, listarIntegrantes, nuevoId,
  personasDeLaFamilia, type Integrante, type Persona,
} from "@kasa/compartido/datos";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { Campo } from "../../componentes/Campo";
import { BannerError, Esqueleto } from "../../componentes/Estados";
import { AvisoError, Pantalla } from "../../componentes/Pantalla";
import { useFamilia } from "../../datos/familia";
import { useSesion } from "../../datos/sesion";
import { supabase } from "../../datos/supabase";
import { useTema, familia as fuente } from "../../tema";
import { useHoy } from "../calendario/datos";
import { SelectorMomento } from "../calendario/SelectorMomento";
import { useAlDia } from "../finanzas/datos";

const ir = (ruta: string) => router.push(ruta as Href);

interface DineroLeido { dinero: DineroMenor; asignaciones: Asignacion[]; gastos: Gasto[]; categorias: Categoria[]; personas: Map<string, Persona> }

/** El dinero de un Menor. Igual que en web. */
function useDineroDe(familiaId: string, menorId: string) {
  const [leido, setLeido] = useState<DineroLeido | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async (): Promise<boolean> => {
    try {
      const [dinero, asignaciones, gastos, categorias, personas] = await Promise.all([
        leerDineroMenor(supabase, familiaId, menorId), listarAsignaciones(supabase, familiaId, menorId), listarGastosDelMenor(supabase, familiaId, menorId),
        listarCategorias(supabase, familiaId), personasDeLaFamilia(supabase, familiaId),
      ]);
      setLeido({ dinero, asignaciones, gastos, categorias, personas });
      setError(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }, [familiaId, menorId]);
  useAlDia(recargar);
  return { leido, error, recargar };
}

let avisoPendiente: string | null = null;

function Historial({ movimientos, hoy, alBorrar }: { movimientos: MovimientoMenor[]; hoy: Date; alBorrar?: (m: MovimientoMenor) => void }) {
  const { colores } = useTema();
  if (movimientos.length === 0) return <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>Todavía no hay movimientos.</Text>;
  return (
    <View style={{ gap: espacio.s }}>
      {movimientos.map((m) => (
        <View key={`${m.tipo}-${m.id}`} style={{ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingHorizontal: espacio.m,
          borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
          <View accessible accessibilityLabel={`${textoMovimientoMenor(m)}. ${textoFechaGasto(m.fecha, hoy)}`} style={{ flex: 1 }}>
            <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{m.tipo === "recibio" ? `${m.texto} ${m.monto}` : m.texto}</Text>
            <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>
              {[textoFechaGasto(m.fecha, hoy), m.tipo === "recibio" ? null : m.monto].filter(Boolean).join(". ")}
            </Text>
          </View>
          {m.tipo === "recibio" && alBorrar ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Borrar. ${textoMovimientoMenor(m)}`} onPress={() => alBorrar(m)}
              style={({ pressed }) => ({ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, paddingHorizontal: espacio.s, alignItems: "center",
                justifyContent: "center", borderRadius: radio.control, borderWidth: 1, borderColor: colores.borde, backgroundColor: pressed ? colores.azulClaro : colores.fondo })}>
              <Text style={{ fontFamily: fuente.seminegrita, fontSize: 14, color: colores.error }}>Borrar</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Saldo({ texto }: { texto: string }) {
  const { colores } = useTema();
  return <Text adjustsFontSizeToFit numberOfLines={2} style={{ fontFamily: fuente.negrita, fontSize: 32, color: colores.tinta }}>{texto}</Text>;
}

/** Tu dinero, arriba de Finanzas para el Menor (RF-40). Igual que en web. */
export function TuDinero({ yo, familiaId }: { yo: string; familiaId: string }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const { leido, error, recargar } = useDineroDe(familiaId, yo);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!leido) return <Esqueleto filas={1} etiqueta="Cargando tu dinero" />;
  const movs = historialMenor({ menorId: yo, asignaciones: leido.asignaciones, gastos: leido.gastos, categorias: leido.categorias, paraElMenor: true });
  return (
    <View style={{ gap: espacio.m, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: colores.borde }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Tu dinero</Text>
        <Pressable accessibilityRole="link" accessibilityLabel="Ver todo: tu dinero" onPress={() => ir(`/finanzas/menores/${yo}`)} hitSlop={8}
          style={{ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, justifyContent: "center" }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Ver todo</Text>
        </Pressable>
      </View>
      <Saldo texto={textoSaldoMenor(leido.dinero.saldoCentavos, true)} />
      <Historial movimientos={movs.slice(0, 3)} hoy={hoy} />
    </View>
  );
}

/** Dinero de los menores, en Finanzas para los adultos. Solo si hay algún Menor. Igual que en web. */
export function TarjetaMenores({ familiaId }: { familiaId: string }) {
  const { colores } = useTema();
  const [menores, setMenores] = useState<{ menor: Integrante; saldo: number }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recargar = useCallback(async () => {
    try {
      const integrantes = (await listarIntegrantes(supabase, familiaId)).filter((i) => i.rol === "menor");
      const saldos = await Promise.all(integrantes.map((m) => leerDineroMenor(supabase, familiaId, m.id)));
      setMenores(integrantes.map((menor, k) => ({ menor, saldo: saldos[k]?.saldoCentavos ?? 0 })));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familiaId]);
  useAlDia(recargar);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!menores || menores.length === 0) return null;
  return (
    <View style={{ gap: espacio.m, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: colores.borde }}>
      <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Dinero de los menores</Text>
      {menores.map(({ menor, saldo }) => (
        <Pressable key={menor.id} accessibilityRole="button" accessibilityLabel={`${menor.nombre}. ${textoSaldoMenor(saldo, false)}`}
          onPress={() => ir(`/finanzas/menores/${menor.id}`)}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 56, paddingHorizontal: espacio.m,
            borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
          <Text style={{ flex: 1, fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{menor.nombre}</Text>
          <Text style={{ fontFamily: fuente.normal, fontSize: 16, color: colores.tinta }}>{textoSaldoMenor(saldo, false)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Dinero de un Menor; el Menor ve el suyo. Igual que en web. */
export function VerDineroMenor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const adulto = esAdulto(familia?.rol);
  const permitido = !!sesion && !!familia && (adulto || sesion.user.id === id);
  const fuera = !!sesion && !!familia && !permitido;
  useEffect(() => {
    if (fuera) router.replace("/finanzas" as Href);
  }, [fuera]);
  return permitido ? <Contenido key={id} menorId={id} yo={sesion!.user.id} familiaId={familia!.id} adulto={adulto} /> : null;
}

function Contenido({ menorId, yo, familiaId, adulto }: { menorId: string; yo: string; familiaId: string; adulto: boolean }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const { leido, error, recargar } = useDineroDe(familiaId, menorId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    if (avisoPendiente) {
      setAviso(avisoPendiente);
      avisoPendiente = null;
    }
  }, []));
  if (!leido) return <Pantalla titulo="" enPestana>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando el dinero" />}</Pantalla>;
  const nombre = nombrePersona(menorId, "", leido.personas);
  const propio = menorId === yo;
  const movs = historialMenor({ menorId, asignaciones: leido.asignaciones, gastos: leido.gastos, categorias: leido.categorias, paraElMenor: propio });
  const borrar = (m: MovimientoMenor) => {
    if (m.tipo !== "recibio") return;
    const [titulo, ...resto] = confirmacionBorrarAsignacion(m.asignacion, nombre).split("? ");
    Alert.alert(`${titulo}?`, resto.join("? "), [{ text: "Cancelar", style: "cancel" }, {
      text: "Borrar", style: "destructive", onPress: () => void (async () => {
        setErrorAccion(null);
        try {
          await borrarAsignacion(supabase, m.id);
          setAviso("Borrado");
          await recargar();
        } catch (e) {
          setErrorAccion((e as Error).message);
        }
      })(),
    }]);
  };
  return (
    <Pantalla titulo={propio ? "Tu dinero" : `Dinero de ${nombre}`} enPestana>
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{aviso}</Text>
        </View>
      ) : null}
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      <Saldo texto={textoSaldoMenor(leido.dinero.saldoCentavos, propio)} />
      {adulto ? (
        <View style={{ gap: espacio.s }}>
          <Boton texto="Dar dinero" alPresionar={() => ir(`/finanzas/menores/${menorId}/dar`)} />
          <Boton texto={`Registrar compra para ${nombre}`} variante="secundario" alPresionar={() => ir(`/finanzas/nuevo?para=${menorId}`)} />
        </View>
      ) : null}
      <AvisoError mensaje={errorAccion} />
      <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Historial</Text>
      <Historial movimientos={movs} hoy={hoy} alBorrar={adulto ? borrar : undefined} />
    </Pantalla>
  );
}

/** Dar dinero a un Menor (RF-40). Igual que en web. */
export function DarDinero() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { familia } = useFamilia();
  const adulto = esAdulto(familia?.rol);
  const fuera = !!familia && !adulto;
  useEffect(() => {
    if (fuera) router.replace("/finanzas" as Href);
  }, [fuera]);
  return <Pantalla titulo="Dar dinero" enPestana>{familia && adulto ? <FormularioDinero key={id} menorId={id} familiaId={familia.id} /> : null}</Pantalla>;
}

function FormularioDinero({ menorId, familiaId }: { menorId: string; familiaId: string }) {
  const { colores } = useTema();
  const [id] = useState(nuevoId);
  const [campos, setCampos] = useState<BorradorDinero>(() => dineroNuevo(claveDia(new Date())));
  const [mas, setMas] = useState(false);
  const [fechaElegida, setFechaElegida] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (x: Partial<BorradorDinero>) => setCampos((p) => ({ ...p, ...x }));
  const salir = () => router.dismissTo(`/finanzas/menores/${menorId}` as Href);
  async function guardar() {
    const hoy = claveDia(new Date());
    const b = fechaElegida ? campos : { ...campos, fecha: hoy };
    const p = validarDinero(b, hoy);
    setProblema(p);
    if (p) return;
    setGuardando(true);
    try {
      await darDinero(supabase, { id, familiaId, menorId, borrador: b, hoy });
      avisoPendiente = "Dinero guardado";
      salir();
    } catch (e) {
      setProblema((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  const fecha = fechaElegida ? campos.fecha : claveDia(new Date());
  return (
    <View style={{ gap: espacio.l }}>
      <Campo etiqueta="Monto" keyboardType="decimal-pad" placeholder="0.00" value={campos.monto} onChangeText={(monto) => cambiar({ monto })} />
      <Campo etiqueta="Concepto" value={campos.concepto} maxLength={LARGO_CONCEPTO} onChangeText={(concepto) => cambiar({ concepto })} />
      <View accessibilityLabel="Conceptos sugeridos" style={{ flexDirection: "row", flexWrap: "wrap", gap: espacio.s }}>
        {CONCEPTOS_DINERO.map((c) => {
          const activo = campos.concepto === c;
          return (
            <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: activo }} onPress={() => cambiar({ concepto: c })}
              style={{ minHeight: tamano.toqueMinimo, justifyContent: "center", paddingHorizontal: espacio.l, borderRadius: radio.completo, borderWidth: 1.5,
                borderColor: activo ? colores.marcaTexto : colores.borde, backgroundColor: activo ? colores.azulClaro : colores.fondo }}>
              <Text style={{ fontFamily: activo ? fuente.seminegrita : fuente.normal, fontSize: 16, color: activo ? colores.marcaTexto : colores.tinta }}>{activo ? "✓ " : ""}{c}</Text>
            </Pressable>
          );
        })}
      </View>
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
      <AvisoError mensaje={problema} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Dar dinero" alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={salir} deshabilitado={guardando} />
      </View>
    </View>
  );
}
