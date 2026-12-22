import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import type { Articulo, Evento, Integrante, Persona, ResumenGastos, ResumenLista } from "@kasa/compartido/datos";
import { dinero, formatear } from "@kasa/compartido/dinero";
import {
  eventosDeHoyYManiana, listasActivas, MAXIMO_SUPER_INICIO, quienTieneQueHoy, mesDe, nombreMes, nombreVisibilidadNota, sumarMeses, textoPendientes, ultimasNotas, yaPaso, type Nota,
} from "@kasa/compartido/dominio";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { estadoEfectivo, montoPorPagar, resumenParaInicio, textoVencimiento, type CuentaPorPagar } from "@kasa/compartido/dominio";
import { Avatar } from "../../componentes/Avatar";
import { BannerError, Esqueleto } from "../../componentes/Estados";
import { Fila } from "../../componentes/Opciones";
import { useTema, familia } from "../../tema";
import { FilaEvento } from "../calendario/Piezas";
import { TarjetaNota } from "../notas/Piezas";

/**
 * Los bloques de Inicio (RF-11 y RF-29). Cada uno muestra su carga, su vacío y su error por
 * su cuenta: si falla uno, los otros se siguen viendo. Mismos nombres y props que en web.
 */

/** Lo que cada bloque recibe de su hook: null mientras carga. */
interface Lectura<T> {
  datos: T | null;
  error: string | null;
  recargar: () => void;
}

const ir = (ruta: string) => router.push(ruta as Href);

/** Aspecto de sección del prototipo (SPEC 16): con borde, con fondo superficie o azul de marca. */
type Variante = "borde" | "superficie" | "marca";

function Bloque({ titulo, ver, variante = "borde", children }:
  { titulo: string; ver?: { texto: string; ruta: string }; variante?: Variante; children: ReactNode }) {
  const { colores } = useTema();
  const marca = variante === "marca";
  return (
    <View style={{ gap: espacio.m, padding: espacio.xl, borderRadius: radio.seccion, borderWidth: 1.5,
      borderColor: variante === "borde" ? colores.borde : "transparent",
      backgroundColor: marca ? colores.marca : variante === "superficie" ? colores.superficie : "transparent" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m, flexWrap: "wrap" }}>
        <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 19, color: marca ? colores.sobreMarca : colores.tinta }}>{titulo}</Text>
        {ver ? (
          <Pressable accessibilityRole="link" onPress={() => ir(ver.ruta)} hitSlop={8}
            style={{ minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
            <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: marca ? colores.sobreMarca : colores.marcaTexto }}>{ver.texto}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Vacío dentro de un bloque: una frase y una acción. */
function Vacio({ texto, accion }: { texto: string; accion: { texto: string; ruta: string } }) {
  const { colores } = useTema();
  return (
    <View style={{ alignItems: "flex-start", gap: espacio.s, padding: espacio.l, borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
      <Text style={{ fontFamily: familia.normal, fontSize: 16, color: colores.secundario }}>{texto}</Text>
      <Pressable accessibilityRole="button" onPress={() => ir(accion.ruta)}
        style={({ pressed }) => ({ minHeight: tamano.toqueMinimo, justifyContent: "center", paddingHorizontal: espacio.l, borderRadius: radio.control,
          borderWidth: 1.5, borderColor: colores.borde, backgroundColor: pressed ? colores.azulClaro : colores.fondo })}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{accion.texto}</Text>
      </Pressable>
    </View>
  );
}

/** Carga o error del bloque. */
function Estado<T>({ lectura, etiqueta }: { lectura: Lectura<T>; etiqueta: string }) {
  if (lectura.error) return <BannerError mensaje={lectura.error} alReintentar={lectura.recargar} />;
  return lectura.datos === null ? <Esqueleto filas={2} etiqueta={etiqueta} /> : null;
}

function Dia({ titulo, recuadro, children }: { titulo: string; recuadro?: boolean; children: ReactNode }) {
  const { colores } = useTema();
  return (
    <View style={[{ gap: espacio.s }, recuadro ? { paddingVertical: espacio.m, paddingHorizontal: espacio.l, borderRadius: radio.tarjeta, backgroundColor: colores.superficie } : null]}>
      <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 15, color: recuadro ? colores.tinta : colores.marcaTexto }}>{titulo}</Text>
      {children}
    </View>
  );
}

function Nada({ texto }: { texto: string }) {
  const { colores } = useTema();
  return <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>{texto}</Text>;
}

/**
 * Quién tiene qué hoy (SPEC 16): una tarjeta por integrante con lo primero que le toca. Sin
 * integrantes todavía, esqueleto; si la lectura de quién va falla, cuenta quien creó el evento.
 */
export function BloqueQuienes({ integrantes, eventos, participantes, ahora, yo }: {
  integrantes: Integrante[] | null; eventos: Evento[] | null; participantes: Map<string, string[]> | null; ahora: Date; yo: string;
}) {
  const { colores } = useTema();
  const listo = integrantes !== null && eventos !== null && participantes !== null;
  const quienes = listo ? quienTieneQueHoy({ integrantes, eventosHoy: eventosDeHoyYManiana(eventos, ahora).hoy, participantes, ahora, yo }) : [];
  const porId = new Map((integrantes ?? []).map((x) => [x.id, x]));
  return (
    <Bloque titulo="Quién tiene qué hoy" variante="superficie">
      {listo ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espacio.s }}>
          {quienes.map((q) => {
            const x = porId.get(q.id);
            return (
              <View key={q.id} accessible accessibilityLabel={`${q.nombre}: ${q.texto}`}
                style={{ flexGrow: 1, flexBasis: 140, gap: espacio.s, padding: espacio.l, borderRadius: radio.tarjeta, backgroundColor: colores.fondo }}>
                <Avatar nombre={x?.nombre ?? q.nombre} color={x?.color ?? null} fotoRuta={x?.fotoRuta} tamano={40} />
                <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.tinta }}>{q.nombre}</Text>
                <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{q.texto}</Text>
              </View>
            );
          })}
        </View>
      ) : <Esqueleto filas={1} etiqueta="Cargando quién tiene qué hoy" />}
    </Bloque>
  );
}

export function BloqueCalendario({ lectura, ahora, yo, personas }:
  { lectura: Lectura<Evento[]>; ahora: Date; yo: string; personas: Map<string, Persona> }) {
  const { colores } = useTema();
  const { hoy, maniana } = eventosDeHoyYManiana(lectura.datos ?? [], ahora);
  const abrir = (e: Evento) => ir(`/calendario/${e.id}`);
  return (
    <Bloque titulo="Hoy y mañana" ver={{ texto: "Abrir calendario", ruta: "/calendario" }}>
      <Estado lectura={lectura} etiqueta="Cargando el calendario" />
      {lectura.datos === null ? null : hoy.length === 0 && maniana.length === 0 ? (
        <Vacio texto="Nada en el calendario hoy ni mañana." accion={{ texto: "Agregar evento", ruta: "/calendario/nuevo" }} />
      ) : (
        <>
          <Dia titulo="Hoy">
            {hoy.length ? (
              <View style={{ gap: espacio.s, paddingLeft: espacio.l, borderLeftWidth: 2, borderLeftColor: colores.borde }}>
                {hoy.map((e) => <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} paso={yaPaso(e, ahora)} alPresionar={() => abrir(e)} />)}
              </View>
            ) : <Nada texto="Nada para hoy." />}
          </Dia>
          <Dia titulo="Mañana" recuadro>
            {maniana.length ? (
              <View style={{ gap: espacio.s }}>
                {maniana.map((e) => <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} alPresionar={() => abrir(e)} />)}
              </View>
            ) : <Nada texto="Nada para mañana." />}
          </Dia>
        </>
      )}
    </Bloque>
  );
}

/** "Familiar. 3 pendientes. Total: $101.00" */
function detalleLista(l: ResumenLista): string {
  const partes = [nombreVisibilidadNota[l.visibilidad], textoPendientes(l.pendientes)];
  if (l.totalCentavos > 0) partes.push(`Total: ${formatear(dinero(l.totalCentavos))}`);
  return partes.join(". ");
}

export function BloqueListas({ lectura }: { lectura: Lectura<ResumenLista[]> }) {
  const activas = listasActivas(lectura.datos ?? []);
  return (
    <Bloque titulo="Listas activas" ver={{ texto: "Ver todas", ruta: "/listas" }}>
      <Estado lectura={lectura} etiqueta="Cargando listas" />
      {lectura.datos === null ? null : activas.length === 0 ? (
        <Vacio texto="Todo hecho en tus listas." accion={{ texto: "Ver listas", ruta: "/listas" }} />
      ) : (
        <View style={{ gap: espacio.s }}>
          {activas.map((l) => (
            <Fila key={l.id} titulo={l.nombre} detalle={detalleLista(l)} etiqueta={`${l.nombre}. ${detalleLista(l)}`}
              alPresionar={() => router.push({ pathname: "/listas/[id]", params: { id: l.id } })} />
          ))}
        </View>
      )}
    </Bloque>
  );
}

export function BloqueNotas({ lectura, yo, nombres }: { lectura: Lectura<Nota[]>; yo: string; nombres: Map<string, string> }) {
  const notas = ultimasNotas(lectura.datos ?? []);
  return (
    <Bloque titulo="Notas" ver={{ texto: "Ver notas", ruta: "/notas" }}>
      <Estado lectura={lectura} etiqueta="Cargando notas" />
      {lectura.datos === null ? null : notas.length === 0 ? (
        <Vacio texto="Todavía no hay notas." accion={{ texto: "Nueva nota", ruta: "/notas/nueva" }} />
      ) : (
        <View style={{ gap: espacio.m }}>
          {notas.map((x) => <TarjetaNota key={x.id} nota={x} yo={yo} nombres={nombres} alPresionar={() => ir(`/notas/${x.id}`)} />)}
        </View>
      )}
    </Bloque>
  );
}

/** Lo gastado del 1 a hoy y el mes anterior completo (RF-29). Solo para adultos. */
export function BloqueFinanzas({ lectura, hoy }: { lectura: Lectura<ResumenGastos>; hoy: string }) {
  const { colores } = useTema();
  const r = lectura.datos;
  const mes = mesDe(hoy);
  return (
    <Bloque titulo="Finanzas" ver={{ texto: "Ver finanzas", ruta: "/finanzas" }}>
      <Estado lectura={lectura} etiqueta="Cargando los gastos" />
      {r === null ? null : r.totalCentavos === 0 && r.anteriorCentavos === 0 ? (
        <Vacio texto="Todavía no hay gastos este mes." accion={{ texto: "Registrar gasto", ruta: "/finanzas/nuevo" }} />
      ) : (
        <Pressable accessibilityRole="button" onPress={() => ir("/finanzas")}
          style={({ pressed }) => ({ gap: espacio.xs, padding: espacio.l, borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
          <Text style={{ fontFamily: familia.negrita, fontSize: 22, color: colores.tinta }}>{nombreMes(mes)}: {formatear(dinero(r.totalCentavos))}</Text>
          <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>
            {nombreMes(sumarMeses(mes, -1))} completo: {formatear(dinero(r.anteriorCentavos))}
          </Text>
        </Pressable>
      )}
    </Bloque>
  );
}

/**
 * Por pagar (RF-11, SPEC 11 y 16), solo adultos: tarjeta azul con lo vencido y lo que vence en
 * 7 días. Sin nada, no se muestra. Vencida se dice con la palabra, no solo en color. Igual que en web.
 */
export function BloquePorPagar({ lectura, hoy }: { lectura: Lectura<CuentaPorPagar[]>; hoy: string }) {
  const { colores } = useTema();
  const r = lectura.datos ? resumenParaInicio(lectura.datos, hoy) : null;
  if (r && r.visibles.length === 0 && !lectura.error) return null;
  return (
    <Bloque titulo="Por pagar" variante="marca">
      <Estado lectura={lectura} etiqueta="Cargando lo que hay por pagar" />
      {r ? (
        <View>
          {r.visibles.map((c, k) => {
            const vencida = estadoEfectivo(c, hoy) === "vencida";
            const detalle = `${vencida ? "Vencida. " : ""}${textoVencimiento(c, hoy)}`;
            return (
              <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.nombre}, ${montoPorPagar(c)}. ${detalle}`}
                onPress={() => ir(`/finanzas/por-pagar/${c.id}`)}
                style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m,
                  paddingVertical: espacio.s, opacity: pressed ? 0.7 : 1,
                  borderTopWidth: k === 0 ? 0 : 1, borderTopColor: "rgba(255,255,255,0.2)" })}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.sobreMarca }}>{c.nombre}</Text>
                  <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.sobreMarca }}>{detalle}</Text>
                </View>
                <Text style={{ fontFamily: familia.negrita, fontSize: 20, color: colores.sobreMarca }}>{montoPorPagar(c)}</Text>
              </Pressable>
            );
          })}
          {r.mas ? <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.sobreMarca }}>y {r.mas} más</Text> : null}
        </View>
      ) : null}
      <Pressable accessibilityRole="link" onPress={() => ir("/finanzas/por-pagar")}
        style={({ pressed }) => ({ minHeight: 46, alignItems: "center", justifyContent: "center", borderRadius: radio.control,
          backgroundColor: colores.fondo, opacity: pressed ? 0.8 : 1 })}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Ver las finanzas de la casa</Text>
      </Pressable>
    </Bloque>
  );
}

/**
 * Falta del súper (SPEC 16): lo pendiente de la primera lista de Compras de la familia, como
 * etiquetas (hasta 8 y "y N más"). Sin esa lista, no se muestra. Igual que en web.
 */
export function BloqueSuper({ lista, lectura }: { lista: ResumenLista | null; lectura: Lectura<Articulo[]> }) {
  const { colores } = useTema();
  if (!lista) return null;
  const pendientes = (lectura.datos ?? []).filter((a) => !a.hecho);
  const visibles = pendientes.slice(0, MAXIMO_SUPER_INICIO);
  const mas = pendientes.length - visibles.length;
  return (
    <Bloque titulo="Falta del súper" ver={{ texto: "Abrir lista", ruta: `/listas/${lista.id}` }}>
      <Estado lectura={lectura} etiqueta="Cargando la lista del súper" />
      {lectura.datos === null ? null : pendientes.length === 0 ? (
        <Nada texto="Ya está todo comprado." />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espacio.s }} accessibilityLabel={`Falta en ${lista.nombre}`}>
          {visibles.map((a) => (
            <Text key={a.id} style={{ fontFamily: familia.seminegrita, fontSize: 15, color: colores.marcaTexto, backgroundColor: colores.azulClaro,
              paddingVertical: espacio.s, paddingHorizontal: espacio.l, borderRadius: radio.completo, overflow: "hidden" }}>{a.texto}</Text>
          ))}
          {mas > 0 ? <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario, paddingVertical: espacio.s }}>y {mas} más</Text> : null}
        </View>
      )}
    </Bloque>
  );
}
