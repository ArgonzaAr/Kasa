/**
 * Buscador del portal (SPEC 22): notas, eventos y gastos desde el encabezado. Qué sale lo
 * decide la base (`buscar`, con la RLS de quien busca); aquí solo se arma lo que se ve.
 */
import { dinero, formatear, type Moneda } from "../dinero";
import { claveDia, fechaLocal, textoHora } from "./calendario";
import { diaDeGasto, NOMBRE_SIN_CATEGORIA } from "./gastos";
import type { Visibilidad } from "./listas";

/** Desde 2 letras y hasta 100; 5 por grupo; una pausa de 250 ms al escribir. */
export const BUSQUEDA = { minimo: 2, maximo: 100, porGrupo: 5, pausaMs: 250 } as const;

export interface ResultadoNota {
  id: string;
  titulo: string;
  visibilidad: Visibilidad;
  fijada: boolean;
  /** ISO. */
  actualizadoEn: string;
}

export interface ResultadoEvento {
  id: string;
  titulo: string;
  /** ISO en UTC; en uno de todo el día, las 12:00 UTC de su fecha. */
  inicio: string;
  fin: string | null;
  todoElDia: boolean;
}

export interface ResultadoGasto {
  id: string;
  nota: string | null;
  /** Nombre de la categoría; null si no tiene. */
  categoria: string | null;
  montoCentavos: number;
  moneda: Moneda;
  /** "2026-12-18". */
  fecha: string;
}

export interface ResultadosBusqueda {
  notas: ResultadoNota[];
  eventos: ResultadoEvento[];
  gastos: ResultadoGasto[];
}

export const SIN_RESULTADOS: ResultadosBusqueda = { notas: [], eventos: [], gastos: [] };

/** Lo escrito, listo para buscar; null si todavía no alcanza (menos de 2 letras). */
export function textoParaBuscar(texto: string): string | null {
  const t = texto.trim();
  return t.length >= BUSQUEDA.minimo ? t.slice(0, BUSQUEDA.maximo) : null;
}

export const hayResultados = (r: ResultadosBusqueda): boolean => r.notas.length + r.eventos.length + r.gastos.length > 0;

export const textoSinResultados = (texto: string): string => `Nada coincide con «${texto.trim()}».`;

/** "Café para la oficina", o "Sin título". */
export const tituloResultadoNota = (n: Pick<ResultadoNota, "titulo">): string => n.titulo.trim() || "Sin título";

const mayuscula = (t: string) => t.charAt(0).toLocaleUpperCase("es") + t.slice(1);

/** "Sáb 12 de enero", con el año si no es el actual. */
export function fechaCorta(d: Date, hoy: Date = new Date()): string {
  const semana = mayuscula(d.toLocaleDateString("es-MX", { weekday: "short" }).replace(/\.$/, ""));
  const mes = d.toLocaleDateString("es-MX", { month: "long" });
  const anio = d.getFullYear() !== hoy.getFullYear() ? ` de ${d.getFullYear()}` : "";
  return `${semana} ${d.getDate()} de ${mes}${anio}`;
}

/** "Sáb 12 de enero, 8:00 p.m."; sin hora si es de todo el día. */
export function textoFechaResultado(e: Pick<ResultadoEvento, "inicio" | "todoElDia">, hoy: Date = new Date()): string {
  const inicio = fechaLocal(e.inicio, e.todoElDia);
  return e.todoElDia ? fechaCorta(inicio, hoy) : `${fechaCorta(inicio, hoy)}, ${textoHora(inicio)}`;
}

/** "Súper · Despensa de la semana · $1,250.00"; sin nota, "Súper · $1,250.00". */
export function textoDeGasto(gasto: Pick<ResultadoGasto, "nota" | "montoCentavos" | "moneda">, categoria: string | null): string {
  const nota = gasto.nota?.trim();
  return [categoria?.trim() || NOMBRE_SIN_CATEGORIA, nota, formatear(dinero(gasto.montoCentavos, gasto.moneda))].filter(Boolean).join(" · ");
}

/** La fecha de un gasto: "Vie 18 de diciembre". */
export const fechaDeGasto = (fecha: string, hoy: Date = new Date()): string => {
  const d = diaDeGasto(fecha);
  return Number.isNaN(d.getTime()) ? fecha : fechaCorta(d, hoy);
};

/** Si el evento todavía viene: no ha terminado, o es de todo el día y su día no ha acabado. */
function viene(e: Pick<ResultadoEvento, "inicio" | "fin" | "todoElDia">, ahora: Date): boolean {
  const termina = e.fin ?? e.inicio;
  return e.todoElDia ? claveDia(fechaLocal(termina, true)) >= claveDia(ahora) : new Date(termina).getTime() >= ahora.getTime();
}

/** Primero los que vienen (el más cercano arriba) y después los pasados (el más reciente arriba). */
export function ordenarEventos<T extends Pick<ResultadoEvento, "inicio" | "fin" | "todoElDia">>(eventos: readonly T[], ahora: Date = new Date()): T[] {
  const momento = (e: T) => fechaLocal(e.inicio, e.todoElDia).getTime();
  const vienen = eventos.filter((e) => viene(e, ahora)).sort((a, b) => momento(a) - momento(b));
  const pasados = eventos.filter((e) => !viene(e, ahora)).sort((a, b) => momento(b) - momento(a));
  return [...vienen, ...pasados];
}
