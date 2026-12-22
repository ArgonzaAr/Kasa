/**
 * Qué muestra Inicio, el resumen del día (RF-11), igual en móvil y web. Solo elige y
 * ordena: los datos llegan de Calendario, Listas y Notas, ya filtrados por la base (RLS).
 */
import type { Evento } from "../datos/calendario";
import type { ResumenLista } from "../datos/listas";
import { claveDia, eventosPorDia, fechaLocal, sumarDias } from "./calendario";
import { ordenarNotas, type Nota } from "./notas";
import { permisos, type Rol } from "./roles";

/** Listas que caben en el bloque de Inicio. */
export const MAXIMO_LISTAS_INICIO = 4;
/** Notas que caben en el bloque de Inicio. */
export const MAXIMO_NOTAS_INICIO = 3;

/** Lo que Inicio pide al calendario: de hoy a las 0:00 a pasado mañana a las 0:00, en la zona del dispositivo. */
export const rangoInicio = (ahora: Date): { desde: Date; hasta: Date } => ({ desde: sumarDias(ahora, 0), hasta: sumarDias(ahora, 2) });

/** Eventos de hoy y de mañana; en cada día, primero los de todo el día y luego por hora. */
export function eventosDeHoyYManiana(eventos: readonly Evento[], ahora: Date): { hoy: Evento[]; maniana: Evento[] } {
  const dias = eventosPorDia(eventos, rangoInicio(ahora));
  return { hoy: dias.get(claveDia(ahora)) ?? [], maniana: dias.get(claveDia(sumarDias(ahora, 1))) ?? [] };
}

/** ¿Ya terminó? Al llegar su fin (o su inicio, si no tiene); uno de todo el día, al acabar su último día. */
export function yaPaso(evento: Evento, ahora: Date): boolean {
  const ultimo = fechaLocal(evento.fin ?? evento.inicio, evento.todoElDia);
  const termina = evento.todoElDia ? sumarDias(ultimo, 1) : ultimo;
  return termina.getTime() <= ahora.getTime();
}

/** Listas con algo pendiente: las familiares primero y luego las de más pendientes. */
export function listasActivas(listas: readonly ResumenLista[], maximo = MAXIMO_LISTAS_INICIO): ResumenLista[] {
  return listas
    .filter((l) => l.pendientes > 0)
    .sort((a, b) => Number(a.visibilidad === "personal") - Number(b.visibilidad === "personal")
      || b.pendientes - a.pendientes || a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id))
    .slice(0, maximo);
}

/** Las fijadas primero y luego la última editada (RF-24), como en Notas. */
export const ultimasNotas = (notas: readonly Nota[], maximo = MAXIMO_NOTAS_INICIO): Nota[] => ordenarNotas(notas).slice(0, maximo);

/** "Viernes 18 de diciembre". */
export function textoHoy(ahora: Date): string {
  const texto = ahora.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "1 pendiente" o "3 pendientes". */
export const textoPendientes = (n: number): string => (n === 1 ? "1 pendiente" : `${n} pendientes`);

/**
 * ¿Inicio muestra solo "Invitar a tu familia"? Cuando quien administra está sin nadie
 * más y los bloques ya cargaron vacíos (secuencia de Fase 0: "Inicio vacío con
 * botón Invitar"). Mientras algo carga, no: se ven los bloques.
 */
export function soloInvitar(o: {
  rol: Rol | null | undefined;
  integrantes: number | null;
  eventos: number | null;
  listas: number | null;
  notas: number | null;
  /** Centavos gastados en este mes y el anterior. */
  gastos: number | null;
}): boolean {
  return permisos(o.rol).invitar && o.integrantes === 1 && o.eventos === 0 && o.listas === 0 && o.notas === 0 && o.gastos === 0;
}

/**
 * Quién tiene qué hoy (SPEC 16, prototipo): para cada integrante, lo primero que le toca hoy.
 * Un evento cuenta para quienes van (SPEC 15); si no tiene a nadie, para quien lo creó. Lo
 * que ya pasó solo cuenta si no queda nada después. Sin nada: "Día libre".
 */
export function quienTieneQueHoy(o: {
  integrantes: readonly { id: string; nombre: string }[];
  eventosHoy: readonly Evento[];
  participantes: ReadonlyMap<string, readonly string[]>;
  ahora: Date;
  yo: string;
}): { id: string; nombre: string; texto: string }[] {
  const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const describir = (e: Evento) => (e.todoElDia ? `${e.titulo}, todo el día` : `${e.titulo} a las ${hora(e.inicio)}`);
  const ordenados = [...o.eventosHoy].sort((a, b) => Number(yaPaso(a, o.ahora)) - Number(yaPaso(b, o.ahora))
    || Number(b.todoElDia) - Number(a.todoElDia) || a.inicio.localeCompare(b.inicio));
  return o.integrantes.map((i) => {
    const suyo = ordenados.find((e) => {
      const van = o.participantes.get(e.id);
      return van && van.length > 0 ? van.includes(i.id) : e.duenioId === i.id;
    });
    return { id: i.id, nombre: i.id === o.yo ? "Tú" : i.nombre, texto: suyo ? describir(suyo) : "Día libre" };
  });
}

/** La lista del súper para Inicio: la primera de Compras de la familia. */
export const listaDelSuper = <T extends ResumenLista>(listas: readonly T[]): T | null =>
  listas.find((l) => l.tipo === "compras" && l.visibilidad === "familiar") ?? null;

/** Cuántas etiquetas de "Falta del súper" caben. */
export const MAXIMO_SUPER_INICIO = 8;
