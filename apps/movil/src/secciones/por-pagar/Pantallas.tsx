import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Alert, Pressable, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  agruparPorPagar, AVISOS_PAGO, borradorDeCuentaPorPagar, borradorDePago, claveDia, confirmacionBorrarPorPagar, confirmacionDeshacerPago,
  cuentaPorPagarNueva, detalleCuentaPorPagar, esAdulto, estadoEfectivo, LARGO_NOMBRE_POR_PAGAR, montoPorPagar, nombreCuenta, nombrePersona,
  REPETICIONES, textoFechaGasto, textoRepeticion, textoSiguiente, textoVencimiento, validarCuentaPorPagar, validarPago,
  type BorradorCuentaPorPagar, type BorradorPago, type CuentaPorPagar, type Repeticion,
} from "@kasa/compartido/dominio";
import { borrarCuentaPorPagar, deshacerPago, guardarCuentaPorPagar, nuevoId, pagarCuenta } from "@kasa/compartido/datos";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { Campo } from "../../componentes/Campo";
import { BannerError, Esqueleto, EstadoVacio } from "../../componentes/Estados";
import { AvisoError, Pantalla } from "../../componentes/Pantalla";
import { supabase } from "../../datos/supabase";
import { useTema, familia as fuente } from "../../tema";
import { useHoy } from "../calendario/datos";
import { SelectorMomento } from "../calendario/SelectorMomento";
import { Elegir } from "../finanzas/Piezas";
import { dejarAviso, irA, tomarAviso, useAdulto, useCuentaPorPagar, usePorPagar, volverA } from "./datos";

/** Rojo de Vencida (RF-33), siempre con la palabra. */
const ROJO = "#C93B3B";

function useAvisoAlVolver() {
  const [aviso, setAviso] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    const a = tomarAviso();
    if (!a) return;
    setAviso(a);
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, []));
  return [aviso, setAviso] as const;
}

function Aviso({ texto }: { texto: string | null }) {
  const { colores } = useTema();
  return texto ? (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
      <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{texto}</Text>
    </View>
  ) : null;
}

function FilaPorPagar({ c, hoy }: { c: CuentaPorPagar; hoy: string }) {
  const { colores } = useTema();
  const vencida = estadoEfectivo(c, hoy) === "vencida";
  const detalle = detalleCuentaPorPagar(c, hoy);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.nombre}, ${montoPorPagar(c)}. ${detalle}`} onPress={() => irA(`/finanzas/por-pagar/${c.id}`)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingHorizontal: espacio.m,
        borderRadius: radio.tarjeta, borderWidth: vencida ? 1.5 : 0, borderColor: ROJO, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{c.nombre}</Text>
        <Text style={{ fontFamily: vencida ? fuente.seminegrita : fuente.normal, fontSize: 14, color: vencida ? ROJO : colores.secundario }}>{detalle}</Text>
      </View>
      <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{montoPorPagar(c)}</Text>
    </Pressable>
  );
}

/** Por pagar (RF-30, RF-33). Igual que en web. */
export function VerPorPagar() {
  const adulto = useAdulto();
  const { colores } = useTema();
  const hoy = claveDia(useHoy());
  const { cuentas, error, recargar } = usePorPagar(adulto?.familiaId ?? "", hoy, !!adulto);
  const [aviso] = useAvisoAlVolver();
  const [actualizando, setActualizando] = useState(false);
  if (!adulto) return null;
  const g = cuentas ? agruparPorPagar(cuentas, hoy) : null;
  const grupo = (titulo: string, lista: CuentaPorPagar[]) => (lista.length ? (
    <View key={titulo} style={{ gap: espacio.s }}>
      <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>{titulo}</Text>
      {lista.map((c) => <FilaPorPagar key={c.id} c={c} hoy={hoy} />)}
    </View>
  ) : null);
  return (
    <Pantalla titulo="Por pagar" enPestana refrescar={{ activo: actualizando, alRefrescar: () => void (async () => {
      setActualizando(true);
      if (await recargar()) AccessibilityInfo.announceForAccessibility("Cuentas por pagar actualizadas");
      setActualizando(false);
    })() }}>
      <Aviso texto={aviso} />
      <Boton texto="+ Nueva" alPresionar={() => irA("/finanzas/por-pagar/nueva")} />
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {!g ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando lo que hay por pagar" />)
        : g.vencidas.length + g.pendientes.length + g.pagadas.length === 0 ? (
          <EstadoVacio icono="finanzas" titulo="No hay nada por pagar" texto="Anota la luz, la renta o la colegiatura y te avisamos antes de la fecha."
            accion={{ texto: "Agregar cuenta por pagar", alPresionar: () => irA("/finanzas/por-pagar/nueva") }} />
        ) : [grupo("Vencidas", g.vencidas), grupo("Pendientes", g.pendientes), grupo("Pagadas", g.pagadas)]}
    </Pantalla>
  );
}

function EditorPorPagar({ inicial, editando = false, textoGuardar, alGuardar, alCancelar }:
  { inicial: BorradorCuentaPorPagar; editando?: boolean; textoGuardar: string; alGuardar: (b: BorradorCuentaPorPagar) => Promise<void>; alCancelar: () => void }) {
  const { colores } = useTema();
  const [campos, setCampos] = useState(inicial);
  const [mas, setMas] = useState(editando);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (x: Partial<BorradorCuentaPorPagar>) => setCampos((p) => ({ ...p, ...x }));
  async function guardar() {
    const problema = validarCuentaPorPagar(campos);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(campos);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <View style={{ gap: espacio.l }}>
      <Campo etiqueta="Nombre" value={campos.nombre} maxLength={LARGO_NOMBRE_POR_PAGAR} placeholder="Por ejemplo: Luz" onChangeText={(nombre) => cambiar({ nombre })} />
      <Campo etiqueta="Monto" keyboardType="decimal-pad" placeholder="0.00" value={campos.monto} onChangeText={(monto) => cambiar({ monto })} />
      <View style={{ flexDirection: "row" }}>
        <SelectorMomento etiqueta="Fecha límite" modo="fecha" valor={campos.fechaLimite} sugerido={campos.fechaLimite} alCambiar={(fechaLimite) => cambiar({ fechaLimite })} />
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: mas }} onPress={() => setMas(!mas)} hitSlop={8}
        style={{ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{mas ? "Menos opciones" : "Más opciones"}</Text>
      </Pressable>
      {mas ? (
        <>
          <Elegir etiqueta="Repetir" valor={campos.regla ?? ""} alCambiar={(v) => cambiar({ regla: (v || null) as Repeticion | null })}
            opciones={REPETICIONES.map((r) => ({ valor: r.valor ?? "", texto: r.texto }))} />
          <Elegir etiqueta="Avisar" valor={campos.avisoDias === null ? "" : String(campos.avisoDias)} ayuda="El aviso llega a los adultos de la familia a las 9:00."
            alCambiar={(v) => cambiar({ avisoDias: v === "" ? null : Number(v) })}
            opciones={AVISOS_PAGO.map((a) => ({ valor: a.valor === null ? "" : String(a.valor), texto: a.texto }))} />
        </>
      ) : null}
      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto={textoGuardar} alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={alCancelar} deshabilitado={guardando} />
      </View>
    </View>
  );
}

/** Nueva cuenta por pagar (RF-30); también desde el +. */
export function NuevaPorPagar() {
  const adulto = useAdulto();
  const [id] = useState(nuevoId);
  const [inicial] = useState(() => cuentaPorPagarNueva(claveDia(new Date())));
  return (
    <Pantalla titulo="Nueva cuenta por pagar" enPestana>
      {adulto ? (
        <EditorPorPagar inicial={inicial} textoGuardar="Guardar" alCancelar={() => volverA("/finanzas/por-pagar")}
          alGuardar={async (borrador) => {
            await guardarCuentaPorPagar(supabase, { id, nuevo: true, familiaId: adulto.familiaId, borrador });
            dejarAviso("Cuenta por pagar guardada");
            volverA("/finanzas/por-pagar");
          }} />
      ) : null}
    </Pantalla>
  );
}

/** Una cuenta por pagar. Igual que en web. */
export function VerCuentaPorPagar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const adulto = useAdulto();
  return adulto ? <Detalle key={id} id={id} yo={adulto.yo} familiaId={adulto.familiaId} /> : null;
}

function Detalle({ id, yo, familiaId }: { id: string; yo: string; familiaId: string }) {
  const { colores } = useTema();
  const hoyFecha = useHoy();
  const hoy = claveDia(hoyFecha);
  const { leido, error, recargar } = useCuentaPorPagar(id, familiaId);
  const [editando, setEditando] = useState(false);
  const [aviso, setAviso] = useAvisoAlVolver();
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  if (!leido) return <Pantalla titulo="" enPestana>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando" />}</Pantalla>;
  const c = leido.cuenta;
  if (!c) {
    return <Pantalla titulo="" enPestana><EstadoVacio icono="finanzas" titulo="Esta cuenta ya no está" texto="Se borró o no la puedes ver." accion={{ texto: "Ir a Por pagar", alPresionar: () => volverA("/finanzas/por-pagar") }} /></Pantalla>;
  }
  if (editando) {
    return (
      <Pantalla titulo="Editar cuenta por pagar" atras={false} enPestana>
        <EditorPorPagar inicial={borradorDeCuentaPorPagar(c)} editando textoGuardar="Guardar cambios" alCancelar={() => setEditando(false)}
          alGuardar={async (borrador) => {
            await guardarCuentaPorPagar(supabase, { id: c.id, nuevo: false, familiaId, borrador });
            setEditando(false);
            setAviso("Cuenta por pagar guardada");
            await recargar();
          }} />
      </Pantalla>
    );
  }
  const confirmar = (texto: string, accion: () => Promise<void>, boton: string) => {
    const [titulo, ...resto] = texto.split("? ");
    Alert.alert(`${titulo}?`, resto.join("? "), [{ text: "Cancelar", style: "cancel" }, {
      text: boton, style: "destructive", onPress: () => void (async () => {
        setErrorAccion(null);
        try {
          await accion();
        } catch (e) {
          setErrorAccion((e as Error).message);
        }
      })(),
    }]);
  };
  const vencida = estadoEfectivo(c, hoy) === "vencida";
  const personas = new Map(leido.integrantes.map((i) => [i.id, { nombre: i.nombre }]));
  const dato = (nombre: string, valor: string) => (
    <View accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{nombre}</Text>
      <Text style={{ fontFamily: fuente.normal, fontSize: 17, color: colores.tinta }}>{valor}</Text>
    </View>
  );
  return (
    <Pantalla titulo={c.nombre} enPestana>
      <Text style={{ fontFamily: vencida ? fuente.seminegrita : fuente.normal, fontSize: 16, color: vencida ? ROJO : colores.secundario, marginTop: -espacio.m }}>
        {vencida ? "Vencida. " : ""}{textoVencimiento(c, hoy)}
      </Text>
      <Aviso texto={aviso} />
      <View style={{ gap: espacio.m }}>
        {dato("Monto", montoPorPagar(c))}
        {dato("Fecha límite", textoFechaGasto(c.fechaLimite, hoyFecha))}
        {dato("Repetir", textoRepeticion(c.regla) ?? "No se repite")}
        {dato("Avisar", AVISOS_PAGO.find((a) => a.valor === c.avisoDias)?.texto ?? "Sin aviso")}
        {c.estado === "pagada" && c.pagadaPor ? dato("La pagó", nombrePersona(c.pagadaPor, yo, personas)) : null}
      </View>
      {c.estado !== "pagada" && textoSiguiente(c) ? <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>{textoSiguiente(c)}</Text> : null}
      <AvisoError mensaje={errorAccion} />
      <View style={{ gap: espacio.s }}>
        {c.estado === "pagada" ? (
          <>
            {c.gastoId ? <Boton texto="Ver gasto" variante="secundario" alPresionar={() => irA(`/finanzas/${c.gastoId}`)} /> : null}
            <Boton texto="Deshacer pago" variante="secundario" alPresionar={() => confirmar(confirmacionDeshacerPago(c), async () => {
              await deshacerPago(supabase, c.id);
              setAviso("Pago deshecho");
              await recargar();
            }, "Deshacer")} />
          </>
        ) : (
          <>
            <Boton texto="Marcar como pagada" alPresionar={() => irA(`/finanzas/por-pagar/${c.id}/pagar`)} />
            <Boton texto="Editar" variante="secundario" alPresionar={() => setEditando(true)} />
          </>
        )}
        <Boton texto="Borrar" variante="secundario" alPresionar={() => confirmar(confirmacionBorrarPorPagar(c.nombre), async () => {
          await borrarCuentaPorPagar(supabase, c.id);
          dejarAviso("Cuenta por pagar borrada");
          volverA("/finanzas/por-pagar");
        }, "Borrar")} />
      </View>
    </Pantalla>
  );
}

/** Marcar como pagada (RF-31). Igual que en web. */
export function PagarCuenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const adulto = useAdulto();
  return <Pantalla titulo="Marcar como pagada" enPestana>{adulto ? <FormularioPago key={id} id={id} yo={adulto.yo} familiaId={adulto.familiaId} /> : null}</Pantalla>;
}

function FormularioPago({ id, yo, familiaId }: { id: string; yo: string; familiaId: string }) {
  const { colores } = useTema();
  const { leido, error, recargar } = useCuentaPorPagar(id, familiaId);
  const [gastoId] = useState(nuevoId);
  const [campos, setCampos] = useState<BorradorPago | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const salir = () => volverA(`/finanzas/por-pagar/${id}`);
  if (!leido) return error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando" />;
  const c = leido.cuenta;
  if (!c || c.estado === "pagada") {
    return <EstadoVacio icono="finanzas" titulo={c ? "Ya está pagada" : "Esta cuenta ya no está"} texto="Revisa Por pagar." accion={{ texto: "Ir a Por pagar", alPresionar: () => volverA("/finanzas/por-pagar") }} />;
  }
  const b = campos ?? borradorDePago({ yo, cuenta: c, categorias: leido.categorias, hoy: claveDia(new Date()) });
  const cambiar = (x: Partial<BorradorPago>) => setCampos({ ...b, ...x });
  async function guardar() {
    const hoy = claveDia(new Date());
    const p = validarPago(b, hoy);
    setProblema(p);
    if (p) return;
    setGuardando(true);
    try {
      await pagarCuenta(supabase, { id, gastoId, borrador: b, hoy });
      dejarAviso(b.registrarGasto ? "Pagada; se registró el gasto" : "Pagada");
      salir();
    } catch (e) {
      setProblema((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <View style={{ gap: espacio.l }}>
      <Text style={{ fontFamily: fuente.seminegrita, fontSize: 18, color: colores.tinta }}>{c.nombre}, {montoPorPagar(c)}</Text>
      {textoSiguiente(c) ? <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>{textoSiguiente(c)}</Text> : null}
      <Elegir etiqueta="Quién pagó" valor={b.pagoId} alCambiar={(pagoId) => cambiar({ pagoId })}
        opciones={leido.integrantes.filter((i) => esAdulto(i.rol)).map((i) => ({ valor: i.id, texto: i.id === yo ? "Yo" : i.nombre }))} />
      <View style={{ flexDirection: "row" }}>
        <SelectorMomento etiqueta="Fecha" modo="fecha" valor={b.fecha} sugerido={b.fecha} maximo={new Date()} alCambiar={(fecha) => cambiar({ fecha })} />
      </View>
      <Campo etiqueta="Monto" keyboardType="decimal-pad" value={b.monto} ayuda="Puede variar del de la cuenta; la siguiente conserva el original." onChangeText={(monto) => cambiar({ monto })} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: b.registrarGasto }} onPress={() => cambiar({ registrarGasto: !b.registrarGasto })}
        style={{ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: tamano.toqueMinimo }}>
        <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center",
          borderColor: b.registrarGasto ? colores.marca : colores.borde, backgroundColor: b.registrarGasto ? colores.marca : "transparent" }}>
          {b.registrarGasto ? <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: colores.sobreMarca }}>✓</Text> : null}
        </View>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.tinta }}>Registrar el gasto</Text>
      </Pressable>
      {b.registrarGasto ? (
        <>
          <Elegir etiqueta="Categoría" valor={b.categoriaId ?? ""} alCambiar={(v) => cambiar({ categoriaId: v || null })}
            opciones={leido.categorias.map((x) => ({ valor: x.id, texto: x.nombre }))} />
          {leido.cuentas.length ? (
            <Elegir etiqueta="Desde qué cuenta" valor={b.cuentaId ?? ""} alCambiar={(v) => cambiar({ cuentaId: v || null })}
              opciones={[{ valor: "", texto: "Ninguna" }, ...leido.cuentas.map((x) => ({ valor: x.id, texto: nombreCuenta(x) }))]} />
          ) : null}
        </>
      ) : <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>Se marca pagada sin registrar un gasto.</Text>}
      <AvisoError mensaje={problema} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Marcar como pagada" alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={salir} deshabilitado={guardando} />
      </View>
    </View>
  );
}

/** Por pagar en Finanzas (De la casa). Solo si hay alguna cuenta por pagar. Igual que en web. */
export function TarjetaPorPagar({ familiaId, vuelta }: { familiaId: string; vuelta: number }) {
  const { colores } = useTema();
  const hoy = claveDia(useHoy());
  const { cuentas, error, recargar } = usePorPagar(familiaId, hoy);
  const primera = useRef(vuelta);
  useEffect(() => {
    if (vuelta !== primera.current) void recargar();
  }, [vuelta, recargar]);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!cuentas || cuentas.length === 0) return null;
  const g = agruparPorPagar(cuentas, hoy);
  const proximas = [...g.vencidas, ...g.pendientes].slice(0, 3);
  return (
    <View style={{ gap: espacio.m, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: colores.borde }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m }}>
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Por pagar</Text>
        <Pressable accessibilityRole="link" accessibilityLabel="Ver todo: por pagar" onPress={() => irA("/finanzas/por-pagar")} hitSlop={8}
          style={{ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, justifyContent: "center" }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Ver todo</Text>
        </Pressable>
      </View>
      {proximas.length ? proximas.map((c) => {
        const vencida = estadoEfectivo(c, hoy) === "vencida";
        return (
          <Text key={c.id} style={{ fontFamily: vencida ? fuente.seminegrita : fuente.normal, fontSize: 16, color: vencida ? ROJO : colores.tinta }}>
            {c.nombre}, {montoPorPagar(c)}. {vencida ? "Vencida. " : ""}{textoVencimiento(c, hoy)}
          </Text>
        );
      }) : <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.tinta }}>Todo está pagado</Text>}
    </View>
  );
}
