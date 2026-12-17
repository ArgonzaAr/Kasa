/**
 * Reglas de Listas (RF-19 a RF-22, RF-47, RF-48, RN-17), iguales en móvil y web.
 * La base valida lo mismo; aquí solo se adelanta el mensaje para no esperar la red.
 */
import { centavosDesdeTexto, dinero, formatear } from "../dinero";

/** Valores iguales al enum `tipo_lista` de la base. */
export const TIPOS_LISTA = ["compras", "tareas", "peliculas", "otra"] as const;
export type TipoLista = (typeof TIPOS_LISTA)[number];

export const nombreTipoLista: Record<TipoLista, string> = {
  compras: "Compras",
  tareas: "Tareas",
  peliculas: "Películas",
  otra: "Otra",
};

/** Solo las listas de Compras llevan precio y cantidad (RF-47). */
export const llevaPrecio = (tipo: TipoLista): boolean => tipo === "compras";

export type Visibilidad = "familiar" | "personal";

export const nombreVisibilidad: Record<Visibilidad, string> = {
  familiar: "De la familia",
  personal: "Solo yo",
};

export const LARGO_NOMBRE_LISTA = 60;
export const LARGO_ARTICULO = 200;

/** Quita espacios de más. */
export const limpiarTexto = (t: string): string => t.trim().replace(/\s+/g, " ");

export function validarNombreLista(nombre: string): string | null {
  const n = limpiarTexto(nombre);
  if (!n) return "Escribe el nombre de la lista.";
  if (n.length > LARGO_NOMBRE_LISTA) return `Usa ${LARGO_NOMBRE_LISTA} letras o menos.`;
  return null;
}

export function validarArticulo(texto: string): string | null {
  const n = limpiarTexto(texto);
  if (!n) return "Escribe qué hace falta.";
  if (n.length > LARGO_ARTICULO) return `Usa ${LARGO_ARTICULO} letras o menos.`;
  return null;
}

/**
 * Cantidad en milésimas (la base guarda hasta 3 decimales), sin flotantes en el dinero.
 * Acepta "2", "1.5" o "0,25". Vacío es null (sin cantidad). Devuelve undefined si no es válida.
 */
export function cantidadDesdeTexto(texto: string): number | null | undefined {
  const limpio = texto.trim().replace(",", ".");
  if (!limpio) return null;
  const m = /^(\d{1,7})(?:\.(\d{0,3}))?$/.exec(limpio);
  if (!m?.[1]) return undefined;
  const milesimas = Number(m[1]) * 1000 + Number((m[2] ?? "").padEnd(3, "0"));
  return milesimas > 0 ? milesimas : undefined;
}

/** Milésimas a número para guardar en la base (numeric(10,3)) y a texto para mostrar. */
export const cantidadANumero = (milesimas: number): number => milesimas / 1000;
export const cantidadATexto = (cantidad: number): string =>
  Number.isInteger(cantidad) ? String(cantidad) : String(Math.round(cantidad * 1000) / 1000);

export interface ArticuloConPrecio {
  hecho: boolean;
  precioCentavos: number | null;
  cantidad: number | null;
  gastoId: string | null;
}

/** Importe de un artículo: precio × cantidad (1 si no tiene), redondeado al centavo. Sin precio, null. */
export function importeArticulo(a: Pick<ArticuloConPrecio, "precioCentavos" | "cantidad">): number | null {
  if (a.precioCentavos == null) return null;
  const milesimas = a.cantidad == null ? 1000 : Math.round(a.cantidad * 1000);
  // Entero × entero, y una sola división con redondeo al centavo más cercano.
  return Math.round((a.precioCentavos * milesimas) / 1000);
}

/**
 * Total de una lista de Compras (RN-17): suma de precio × cantidad de los artículos
 * tachados que aún no están ligados a un gasto. Un artículo sin precio se tacha y no suma.
 */
export function totalTachados(articulos: readonly ArticuloConPrecio[]): number {
  return articulos.reduce((suma, a) => (a.hecho && !a.gastoId ? suma + (importeArticulo(a) ?? 0) : suma), 0);
}

/** Texto del precio: "$28.00 × 2 = $56.00", o solo el importe si no hay cantidad. Sin precio, null. */
export function textoPrecio(a: Pick<ArticuloConPrecio, "precioCentavos" | "cantidad">): string | null {
  const importe = importeArticulo(a);
  if (importe == null) return null;
  if (a.cantidad == null || a.cantidad === 1) return formatear(dinero(importe));
  return `${formatear(dinero(a.precioCentavos!))} × ${cantidadATexto(a.cantidad)} = ${formatear(dinero(importe))}`;
}

/** Centavos a lo que se muestra en el campo de precio ("28.50"). */
export const precioATexto = (centavos: number | null): string => (centavos == null ? "" : (centavos / 100).toFixed(2));

export type ErroresPrecio = { precio?: string; cantidad?: string };

/** Lee los campos de precio y cantidad de Compras. Vacíos quedan en null. */
export function leerPrecioYCantidad(precio: string, cantidad: string):
  { error: ErroresPrecio } | { valores: { precioCentavos: number | null; cantidadMilesimas: number | null } } {
  const precioCentavos = precio.trim() ? centavosDesdeTexto(precio) : null;
  const cantidadMilesimas = cantidadDesdeTexto(cantidad);
  const error: ErroresPrecio = {};
  if (precio.trim() && precioCentavos == null) error.precio = "Escribe un precio como 28 o 28.50.";
  if (cantidadMilesimas === undefined) error.cantidad = "Escribe una cantidad como 2 o 1.5.";
  if (error.precio || error.cantidad) return { error };
  return { valores: { precioCentavos, cantidadMilesimas: cantidadMilesimas ?? null } };
}
