import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import type { Evento, Persona, ResumenGastos, ResumenLista } from "@kasa/compartido/datos";
import { dinero, formatear } from "@kasa/compartido/dinero";
import {
  eventosDeHoyYManiana, listasActivas, mesDe, nombreMes, nombreVisibilidadNota, sumarMeses, textoPendientes, ultimasNotas, yaPaso, type Nota,
} from "@kasa/compartido/dominio";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { estadoEfectivo, montoPorPagar, resumenParaInicio, textoVencimiento, type CuentaPorPagar } from "@kasa/compartido/dominio";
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

function Bloque({ titulo, ver, children }: { titulo: string; ver: { texto: string; ruta: string }; children: ReactNode }) {
  const { colores } = useTema();
  return (
    <View style={{ gap: espacio.l }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m, flexWrap: "wrap" }}>
        <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 22, color: colores.tinta }}>{titulo}</Text>
        <Pressable accessibilityRole="link" onPress={() => ir(ver.ruta)} hitSlop={8}
          style={{ minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{ver.texto}</Text>
        </Pressable>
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
    <View style={[{ gap: espacio.s }, recuadro ? { padding: espacio.l, borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.tarjeta } : null]}>
      <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 17, color: colores.tinta }}>{titulo}</Text>
      {children}
    </View>
  );
}

function Nada({ texto }: { texto: string }) {
  const { colores } = useTema();
  return <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>{texto}</Text>;
}

export function BloqueCalendario({ lectura, ahora, yo, personas }:
  { lectura: Lectura<Evento[]>; ahora: Date; yo: string; personas: Map<string, Persona> }) {
  const { colores } = useTema();
  const { hoy, maniana } = eventosDeHoyYManiana(lectura.datos ?? [], ahora);
  const abrir = (e: Evento) => ir(`/calendario/${e.id}`);
  return (
    <Bloque titulo="Calendario" ver={{ texto: "Ver calendario", ruta: "/calendario" }}>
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

/** Por pagar (RF-11, SPEC 11), solo adultos: lo vencido y lo que vence en 7 días. Sin nada, no se muestra. Igual que en web. */
export function BloquePorPagar({ lectura, hoy }: { lectura: Lectura<CuentaPorPagar[]>; hoy: string }) {
  const { colores } = useTema();
  const r = lectura.datos ? resumenParaInicio(lectura.datos, hoy) : null;
  if (r && r.visibles.length === 0 && !lectura.error) return null;
  return (
    <Bloque titulo="Por pagar" ver={{ texto: "Ver todo", ruta: "/finanzas/por-pagar" }}>
      <Estado lectura={lectura} etiqueta="Cargando lo que hay por pagar" />
      {r ? (
        <View style={{ gap: espacio.s }}>
          {r.visibles.map((c) => {
            const vencida = estadoEfectivo(c, hoy) === "vencida";
            return (
              <Fila key={c.id} titulo={`${c.nombre}, ${montoPorPagar(c)}`} detalle={`${vencida ? "Vencida. " : ""}${textoVencimiento(c, hoy)}`}
                alPresionar={() => ir(`/finanzas/por-pagar/${c.id}`)} />
            );
          })}
          {r.mas ? <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>y {r.mas} más</Text> : null}
        </View>
      ) : null}
    </Bloque>
  );
}
