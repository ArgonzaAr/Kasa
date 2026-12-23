import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Alert, Pressable, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  borradorDeCuenta, claveDia, confirmacionBorrarCuenta, confirmacionBorrarMovimiento, cuentaNueva, LARGO_NOTA_MOVIMIENTO_CUENTA,
  montoDeMovimiento, movimientoDeCuentaNuevo, movimientosDeCuentaPorDia, nombreCuenta, sumarSaldos, textoFechaGasto, textoMovimiento,
  textoSaldoCuenta, validarMovimientoCuenta, type BorradorMovimientoCuenta, type MovimientoCuenta,
  avanceDeMeta, textoAvanceMeta, textoFaltaMeta, textoMetaCorta,
} from "@kasa/compartido/dominio";
import {
  borrarCuenta, borrarMovimientoCuenta, crearCuenta, editarCuenta, nuevoId, registrarMovimientoCuenta,
} from "@kasa/compartido/datos";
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
import { dejarAviso, irA, tomarAviso, useAdulto, useCuenta, useCuentas, volverA } from "./datos";
import { EditorCuenta } from "./EditorCuenta";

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
  if (!texto) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
      <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{texto}</Text>
    </View>
  );
}

function Saldo({ etiqueta, centavos, meta = null }: { etiqueta: string; centavos: number; meta?: number | null }) {
  const { colores } = useTema();
  return (
    <View style={{ gap: espacio.s, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: colores.borde }}>
      <View accessible>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 15, color: colores.secundario }}>{etiqueta}</Text>
        <Text adjustsFontSizeToFit numberOfLines={2} style={{ fontFamily: fuente.negrita, fontSize: 36, color: colores.tinta }}>{textoSaldoCuenta(centavos)}</Text>
      </View>
      {meta !== null ? <AvanceMeta saldo={centavos} meta={meta} /> : null}
    </View>
  );
}

/** La barra de la meta (SPEC 23): el avance se dice con texto y la barra lo repite. Igual que en web. */
function AvanceMeta({ saldo, meta }: { saldo: number; meta: number }) {
  const { colores } = useTema();
  const texto = textoAvanceMeta(saldo, meta);
  const falta = textoFaltaMeta(saldo, meta);
  const { porcentaje } = avanceDeMeta(saldo, meta);
  return (
    <View style={{ gap: 6 }}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={texto} accessibilityValue={{ min: 0, max: 100, now: porcentaje }}
        style={{ height: 14, borderRadius: 7, overflow: "hidden", backgroundColor: colores.azulClaro }}>
        <View style={{ height: 14, borderRadius: 7, width: `${porcentaje}%`, backgroundColor: colores.marca }} />
      </View>
      <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{texto}</Text>
      {falta ? <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{falta}</Text> : null}
    </View>
  );
}

/** Cuentas compartidas (RF-36). Igual que en web. */
export function VerCuentas() {
  const adulto = useAdulto();
  const { colores } = useTema();
  const { leido, error, recargar } = useCuentas(adulto?.familiaId ?? "", !!adulto);
  const [aviso] = useAvisoAlVolver();
  const [actualizando, setActualizando] = useState(false);
  if (!adulto) return null;
  async function actualizar() {
    setActualizando(true);
    if (await recargar()) AccessibilityInfo.announceForAccessibility("Cuentas actualizadas");
    setActualizando(false);
  }
  return (
    <Pantalla titulo="Cuentas" enPestana refrescar={{ activo: actualizando, alRefrescar: () => void actualizar() }}>
      <Aviso texto={aviso} />
      <Boton texto="+ Nueva cuenta" alPresionar={() => irA("/finanzas/cuentas/nueva")} />
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {leido === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando las cuentas" />) : leido.cuentas.length === 0 ? (
        <EstadoVacio icono="finanzas" titulo="Todavía no hay cuentas compartidas" texto="Registra la cuenta del banco que usa la casa para saber cuánto tiene."
          accion={{ texto: "Agregar cuenta", alPresionar: () => irA("/finanzas/cuentas/nueva") }} />
      ) : (
        <>
          <Saldo etiqueta="Total de las cuentas" centavos={sumarSaldos(leido.saldos)} />
          {leido.cuentas.map((c) => {
            const centavos = leido.saldos.get(c.id) ?? 0;
            const saldo = textoSaldoCuenta(centavos);
            const detalle = [c.banco, c.metaCentavos !== null ? textoMetaCorta(centavos, c.metaCentavos) : null].filter(Boolean).join(" · ");
            return (
              <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={[nombreCuenta(c), saldo, detalle].filter(Boolean).join(". ")} onPress={() => irA(`/finanzas/cuentas/${c.id}`)}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingHorizontal: espacio.m,
                  borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{nombreCuenta(c)}</Text>
                  {detalle ? <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{detalle}</Text> : null}
                </View>
                <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{saldo}</Text>
              </Pressable>
            );
          })}
        </>
      )}
    </Pantalla>
  );
}

/** Nueva cuenta compartida (RF-34). */
export function NuevaCuenta() {
  const adulto = useAdulto();
  const [id] = useState(nuevoId);
  return (
    <Pantalla titulo="Nueva cuenta" enPestana>
      {adulto ? (
        <EditorCuenta inicial={cuentaNueva()} textoGuardar="Guardar cuenta" alCancelar={() => volverA("/finanzas/cuentas")}
          alGuardar={async (borrador) => {
            await crearCuenta(supabase, { id, familiaId: adulto.familiaId, borrador });
            dejarAviso("Cuenta guardada");
            volverA("/finanzas/cuentas");
          }} />
      ) : null}
    </Pantalla>
  );
}

/** Una cuenta: saldo, Depósito, Retiro, Transferir e historial (RF-35, RF-36). */
export function VerCuenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const adulto = useAdulto();
  return adulto ? <Cuenta key={id} id={id} familiaId={adulto.familiaId} /> : null;
}

function Cuenta({ id, familiaId }: { id: string; familiaId: string }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const { leido, error, recargar } = useCuenta(id, familiaId);
  const [aviso, setAviso] = useAvisoAlVolver();
  const [editando, setEditando] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (!leido) {
    return <Pantalla titulo="" enPestana>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando la cuenta" />}</Pantalla>;
  }
  const { cuenta, saldo, movimientos } = leido;
  if (!cuenta) {
    return (
      <Pantalla titulo="" enPestana>
        <EstadoVacio icono="finanzas" titulo="Esta cuenta ya no está" texto="Se borró o no la puedes ver." accion={{ texto: "Ir a Cuentas", alPresionar: () => volverA("/finanzas/cuentas") }} />
      </Pantalla>
    );
  }
  if (editando) {
    return (
      <Pantalla titulo="Editar cuenta" atras={false} enPestana>
        <EditorCuenta inicial={borradorDeCuenta(cuenta)} textoGuardar="Guardar cambios" alCancelar={() => setEditando(false)}
          alGuardar={async (b) => {
            await editarCuenta(supabase, cuenta.id, b);
            setEditando(false);
            setAviso("Cuenta guardada");
            await recargar();
          }} />
      </Pantalla>
    );
  }
  async function hacer(accion: () => Promise<void>) {
    setErrorAccion(null);
    try {
      await accion();
    } catch (e) {
      setErrorAccion((e as Error).message);
    }
  }
  const confirmar = (texto: string, accion: () => Promise<void>) => {
    const [titulo, ...resto] = texto.split("? ");
    Alert.alert(`${titulo}?`, resto.join("? "), [{ text: "Cancelar", style: "cancel" }, { text: "Borrar", style: "destructive", onPress: () => void hacer(accion) }]);
  };
  const borrarElMovimiento = (m: MovimientoCuenta) => confirmar(confirmacionBorrarMovimiento(m), async () => {
    await borrarMovimientoCuenta(supabase, m.id);
    setAviso("Movimiento borrado");
    await recargar();
  });

  return (
    <Pantalla titulo={nombreCuenta(cuenta)} subtitulo={cuenta.banco ?? undefined} enPestana
      refrescar={{ activo: actualizando, alRefrescar: () => void (async () => { setActualizando(true); await recargar(); setActualizando(false); })() }}>
      <Aviso texto={aviso} />
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      <Saldo etiqueta="Saldo actual" centavos={saldo} meta={cuenta.metaCentavos} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Depósito" alPresionar={() => irA(`/finanzas/cuentas/${cuenta.id}/movimiento?tipo=deposito`)} />
        <Boton texto="Retiro" variante="secundario" alPresionar={() => irA(`/finanzas/cuentas/${cuenta.id}/movimiento?tipo=retiro`)} />
        <Boton texto="Transferir" variante="secundario" alPresionar={() => irA(`/finanzas/cuentas/${cuenta.id}/movimiento?tipo=transferencia`)} />
      </View>
      <AvisoError mensaje={errorAccion} />
      <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Movimientos</Text>
      {movimientos.length === 0 ? (
        <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>Todavía no hay movimientos. El saldo es el inicial.</Text>
      ) : movimientosDeCuentaPorDia(movimientos).map((d) => (
        <View key={d.fecha} style={{ gap: espacio.s }}>
          <Text style={{ fontFamily: fuente.negrita, fontSize: 17, color: colores.tinta }}>{textoFechaGasto(d.fecha, hoy)}</Text>
          {d.movimientos.map((m) => {
            const texto = textoMovimiento(m);
            return (
              <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingHorizontal: espacio.m,
                borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
                <View accessible accessibilityLabel={[texto, m.nota].filter(Boolean).join(". ")} style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{texto}</Text>
                  {m.nota ? <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{m.nota}</Text> : null}
                </View>
                <Text importantForAccessibility="no" style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.tinta }}>{montoDeMovimiento(m)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={m.gastoId ? `Ver el gasto. ${texto}` : `Borrar. ${texto}`}
                  onPress={() => (m.gastoId ? irA(`/finanzas/${m.gastoId}`) : borrarElMovimiento(m))}
                  style={({ pressed }) => ({ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, paddingHorizontal: espacio.s, alignItems: "center",
                    justifyContent: "center", borderRadius: radio.control, borderWidth: 1, borderColor: colores.borde, backgroundColor: pressed ? colores.azulClaro : colores.fondo })}>
                  <Text style={{ fontFamily: fuente.seminegrita, fontSize: 14, color: m.gastoId ? colores.marcaTexto : colores.error }}>{m.gastoId ? "Ver gasto" : "Borrar"}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
      <View style={{ gap: espacio.s }}>
        <Boton texto="Editar cuenta" variante="secundario" alPresionar={() => setEditando(true)} />
        <Boton texto="Borrar cuenta" variante="secundario" alPresionar={() => confirmar(confirmacionBorrarCuenta(cuenta.nombre, movimientos.length), async () => {
          await borrarCuenta(supabase, cuenta.id);
          dejarAviso("Cuenta borrada");
          volverA("/finanzas/cuentas");
        })} />
      </View>
    </Pantalla>
  );
}

const TITULOS = { deposito: "Depósito", retiro: "Retiro", transferencia: "Transferir" } as const;

/** Depósito, retiro o transferencia (RF-35). Igual que en web. */
export function NuevoMovimiento() {
  const { id, tipo: t } = useLocalSearchParams<{ id: string; tipo?: string }>();
  const tipo: BorradorMovimientoCuenta["tipo"] = t === "retiro" || t === "transferencia" ? t : "deposito";
  const adulto = useAdulto();
  return (
    <Pantalla titulo={TITULOS[tipo]} enPestana>
      {adulto ? <FormularioMovimiento key={`${id}-${tipo}`} cuentaId={id} familiaId={adulto.familiaId} tipo={tipo} /> : null}
    </Pantalla>
  );
}

function FormularioMovimiento({ cuentaId, familiaId, tipo }: { cuentaId: string; familiaId: string; tipo: BorradorMovimientoCuenta["tipo"] }) {
  const { colores } = useTema();
  const { leido, error, recargar } = useCuenta(cuentaId, familiaId);
  const [id] = useState(nuevoId);
  const [campos, setCampos] = useState(() => movimientoDeCuentaNuevo(tipo, claveDia(new Date())));
  const [mas, setMas] = useState(false);
  const [fechaElegida, setFechaElegida] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (x: Partial<BorradorMovimientoCuenta>) => setCampos((p) => ({ ...p, ...x }));
  const salir = () => volverA(`/finanzas/cuentas/${cuentaId}`);
  if (!leido?.cuenta) return error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={2} etiqueta="Cargando la cuenta" />;
  const destinos = leido.cuentas.filter((c) => c.id !== cuentaId);
  async function guardar() {
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const p = validarMovimientoCuenta(borrador, hoy, cuentaId);
    setProblema(p);
    if (p) return;
    setGuardando(true);
    try {
      await registrarMovimientoCuenta(supabase, { id, cuentaId, borrador, hoy });
      dejarAviso(tipo === "transferencia" ? "Transferencia guardada" : "Movimiento guardado");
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
      <Text style={{ fontFamily: fuente.normal, fontSize: 16, color: colores.secundario }}>
        {tipo === "transferencia" ? `Desde ${nombreCuenta(leido.cuenta)}` : nombreCuenta(leido.cuenta)}
      </Text>
      <Campo etiqueta="Monto" keyboardType="decimal-pad" placeholder="0.00" value={campos.monto} onChangeText={(monto) => cambiar({ monto })} />
      {tipo === "transferencia" ? (
        <Elegir etiqueta="A qué cuenta" valor={campos.destinoId} alCambiar={(destinoId) => cambiar({ destinoId })}
          opciones={destinos.map((c) => ({ valor: c.id, texto: nombreCuenta(c) }))}
          ayuda={destinos.length === 0 ? "Agrega otra cuenta para poder transferir." : undefined} />
      ) : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: mas }} onPress={() => setMas(!mas)} hitSlop={8}
        style={{ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{mas ? "Menos opciones" : "Más opciones"}</Text>
      </Pressable>
      {mas ? (
        <>
          <View style={{ flexDirection: "row" }}>
            <SelectorMomento etiqueta="Fecha" modo="fecha" valor={fecha} sugerido={fecha} maximo={new Date()}
              alCambiar={(elegida) => {
                setFechaElegida(true);
                cambiar({ fecha: elegida });
              }} />
          </View>
          <Campo etiqueta="Nota (opcional)" value={campos.nota} maxLength={LARGO_NOTA_MOVIMIENTO_CUENTA} onChangeText={(nota) => cambiar({ nota })} />
        </>
      ) : null}
      <AvisoError mensaje={problema} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Guardar" alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={salir} deshabilitado={guardando} />
      </View>
    </View>
  );
}

/** Cuentas en Finanzas (De la casa). Sin cuentas, un enlace discreto para agregar la primera. Igual que en web. */
export function TarjetaCuentas({ familiaId, vuelta }: { familiaId: string; vuelta: number }) {
  const { colores } = useTema();
  const { leido, error, recargar } = useCuentas(familiaId);
  const primera = useRef(vuelta);
  useEffect(() => {
    if (vuelta !== primera.current) void recargar();
  }, [vuelta, recargar]);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!leido) return null;
  if (leido.cuentas.length === 0) {
    return (
      <Pressable accessibilityRole="link" onPress={() => irA("/finanzas/cuentas/nueva")} style={{ minHeight: tamano.toqueMinimo, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Agregar una cuenta compartida</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: espacio.m, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1, borderColor: colores.borde }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m }}>
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Cuentas</Text>
        <Pressable accessibilityRole="link" accessibilityLabel="Ver todo: cuentas" onPress={() => irA("/finanzas/cuentas")} hitSlop={8}
          style={{ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, justifyContent: "center" }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Ver todo</Text>
        </Pressable>
      </View>
      {leido.cuentas.map((c) => {
        const saldo = leido.saldos.get(c.id) ?? 0;
        const meta = c.metaCentavos !== null ? `, ${textoMetaCorta(saldo, c.metaCentavos)}` : "";
        return <Text key={c.id} style={{ fontFamily: fuente.normal, fontSize: 17, color: colores.tinta }}>{nombreCuenta(c)}: {textoSaldoCuenta(saldo)}{meta}</Text>;
      })}
    </View>
  );
}
