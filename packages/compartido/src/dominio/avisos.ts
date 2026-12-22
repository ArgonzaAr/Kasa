/**
 * Avisos (SPEC 05), igual en móvil y web. Qué tipos hay, cómo se llaman, quién ve cada
 * preferencia y a dónde lleva cada aviso. Qué avisar y a quién lo decide la base.
 */
import { esAdmin, esAdulto, type Rol } from "./roles";

export const TIPOS_AVISO = ["recordatorio", "pago", "lista", "liquidacion", "familia"] as const;
export type TipoAviso = (typeof TIPOS_AVISO)[number];

export const nombreTipoAviso: Record<TipoAviso, string> = {
  recordatorio: "Recordatorios de eventos",
  pago: "Pagos por vencer",
  lista: "Listas",
  liquidacion: "Pagos entre la familia",
  familia: "Familia",
};

export const ayudaTipoAviso: Record<TipoAviso, string> = {
  recordatorio: "Cuando llega la hora que elegiste en \"Avísame\".",
  pago: "Antes de la fecha límite de una cuenta por pagar, y si se vence.",
  lista: "Cuando alguien agrega algo a una lista de la familia.",
  liquidacion: "Cuando alguien registra que te pagó o que le pagaste.",
  familia: "Cuando alguien se une a la familia.",
};

/** Las preferencias que ve cada quien: "Familia" solo quien administra; los pagos, los adultos. */
export const tiposVisibles = (rol: Rol | null | undefined): TipoAviso[] =>
  TIPOS_AVISO.filter((t) => (t === "familia" ? esAdmin(rol) : t === "liquidacion" || t === "pago" ? esAdulto(rol) : true));

export interface Aviso {
  id: string;
  tipo: TipoAviso;
  titulo: string;
  cuerpo: string | null;
  /** Pantalla que abre al tocarlo, por ejemplo "/listas/…". */
  ruta: string | null;
  leido: boolean;
  creadoEn: string;
}

/** Las rutas que un aviso puede abrir. Cualquier otra cosa no se sigue. */
const RUTAS = /^\/(calendario|listas|finanzas\/por-pagar)\/[0-9a-f-]{36}$|^\/familia$|^\/finanzas(\/saldos)?$/;

/** La pantalla que abre un aviso, solo si es una de las conocidas. */
export function rutaDeAviso(datos: unknown): string | null {
  const ruta = typeof datos === "object" && datos !== null ? (datos as { ruta?: unknown }).ruta : null;
  return typeof ruta === "string" && RUTAS.test(ruta) ? ruta : null;
}

/** Sin fila en preferencia_aviso, el aviso está activo. */
export function preferenciasCompletas(guardadas: Partial<Record<TipoAviso, boolean>>): Record<TipoAviso, boolean> {
  return Object.fromEntries(TIPOS_AVISO.map((t) => [t, guardadas[t] ?? true])) as Record<TipoAviso, boolean>;
}

/** "3 sin leer" o "Todo leído", para que lo no leído no dependa solo del color. */
export function textoSinLeer(avisos: readonly Pick<Aviso, "leido">[]): string {
  const n = avisos.filter((a) => !a.leido).length;
  return n === 0 ? "Todo leído" : n === 1 ? "1 sin leer" : `${n} sin leer`;
}
