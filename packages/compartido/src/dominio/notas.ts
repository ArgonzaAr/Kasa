/**
 * Notas (Fase 3): reglas que comparten móvil y web. La base de datos manda
 * (migración 20261216000001_notas.sql); aquí solo se valida antes de enviar
 * y se ordena lo que llega, también en vivo.
 */
import { esAdulto, type Rol } from "./roles";
// Mismo tipo que Listas: se exporta desde ./listas para no repetirlo en el índice.
import type { Visibilidad } from "./listas";

export const LIMITES_NOTA = { titulo: 120, texto: 10000, casillas: 100, casilla: 300 } as const;

export type TipoNota = "texto" | "casillas";

// Tipos (no interfaces) para que el contenido encaje como JSON al guardarlo.
export type Casilla = {
  id: string;
  texto: string;
  hecha: boolean;
};

export type ContenidoNota = { tipo: "texto"; texto: string } | { tipo: "casillas"; casillas: Casilla[] };

export interface Nota {
  id: string;
  familiaId: string | null;
  duenioId: string;
  visibilidad: Visibilidad;
  titulo: string;
  contenido: ContenidoNota;
  fijada: boolean;
  creadoEn: string;
  actualizadoEn: string;
}

/** Lo que se escribe en el formulario de una nota. */
export interface BorradorNota {
  titulo: string;
  contenido: ContenidoNota;
  visibilidad: Visibilidad;
  fijada: boolean;
}

export const nombreVisibilidadNota: Record<Visibilidad, string> = { familiar: "Familiar", personal: "Personal" };
export const ayudaVisibilidad: Record<Visibilidad, string> = {
  familiar: "La ve toda la familia.",
  personal: "Solo la ves tú. Nadie más, ni quien administra la familia.",
};

export const borradorVacio = (tipo: TipoNota = "texto"): BorradorNota => ({
  titulo: "",
  contenido: tipo === "texto" ? { tipo: "texto", texto: "" } : { tipo: "casillas", casillas: [] },
  visibilidad: "familiar",
  fijada: false,
});

export const borradorDe = (n: Nota): BorradorNota => ({
  titulo: n.titulo,
  contenido: n.contenido.tipo === "texto" ? { ...n.contenido } : { tipo: "casillas", casillas: n.contenido.casillas.map((c) => ({ ...c })) },
  visibilidad: n.visibilidad,
  fijada: n.fijada,
});

let contador = 0;
/** Id corto para una casilla; no necesita crypto (Hermes no siempre lo tiene). */
export function nuevoIdCasilla(): string {
  contador = (contador + 1) % 1296;
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + contador.toString(36);
}

/**
 * Lee el contenido que viene de la base. Si no tiene la forma esperada (por ejemplo,
 * una nota vieja), se trata como texto vacío en lugar de romper la pantalla.
 */
export function leerContenido(valor: unknown): ContenidoNota {
  const v = valor as { tipo?: unknown; texto?: unknown; casillas?: unknown } | null;
  if (v && v.tipo === "casillas" && Array.isArray(v.casillas)) {
    return {
      tipo: "casillas",
      casillas: v.casillas
        .filter((c): c is Casilla => !!c && typeof c.id === "string" && typeof c.texto === "string")
        .map((c) => ({ id: c.id, texto: c.texto, hecha: c.hecha === true })),
    };
  }
  return { tipo: "texto", texto: v && typeof v.texto === "string" ? v.texto : "" };
}

/**
 * Cambia una nota de texto a casillas (cada renglón es una casilla) o de casillas a
 * texto (cada casilla es un renglón). No se pierde lo escrito; solo las marcas de hecho.
 */
export function cambiarTipo(contenido: ContenidoNota, tipo: TipoNota): ContenidoNota {
  if (contenido.tipo === tipo) return contenido;
  if (contenido.tipo === "texto") {
    const renglones = contenido.texto.split("\n").map((r) => r.trim()).filter(Boolean);
    return { tipo: "casillas", casillas: renglones.map((texto) => ({ id: nuevoIdCasilla(), texto, hecha: false })) };
  }
  return { tipo: "texto", texto: contenido.casillas.map((c) => c.texto).filter((t) => t.trim()).join("\n") };
}

/** Quita espacios de sobra y casillas vacías antes de guardar. */
export function limpiarBorrador(b: BorradorNota): BorradorNota {
  const contenido: ContenidoNota = b.contenido.tipo === "texto"
    ? { tipo: "texto", texto: b.contenido.texto.replace(/\s+$/, "") }
    : { tipo: "casillas", casillas: b.contenido.casillas.map((c) => ({ ...c, texto: c.texto.trim() })).filter((c) => c.texto) };
  return { ...b, titulo: b.titulo.trim().replace(/\s+/g, " "), contenido };
}

export const notaVacia = (b: BorradorNota): boolean => {
  const l = limpiarBorrador(b);
  return !l.titulo && (l.contenido.tipo === "texto" ? !l.contenido.texto.trim() : l.contenido.casillas.length === 0);
};

/** Mensaje en español si el borrador no se puede guardar; null si está bien. */
export function validarBorrador(b: BorradorNota): string | null {
  const l = limpiarBorrador(b);
  if (notaVacia(l)) return "Escribe un título o algo en la nota.";
  if (l.titulo.length > LIMITES_NOTA.titulo) return `El título puede tener hasta ${LIMITES_NOTA.titulo} caracteres.`;
  if (l.contenido.tipo === "texto" && l.contenido.texto.length > LIMITES_NOTA.texto) {
    return `La nota puede tener hasta ${LIMITES_NOTA.texto.toLocaleString("es-MX")} caracteres.`;
  }
  if (l.contenido.tipo === "casillas") {
    if (l.contenido.casillas.length > LIMITES_NOTA.casillas) return `Una nota puede tener hasta ${LIMITES_NOTA.casillas} casillas.`;
    if (l.contenido.casillas.some((c) => c.texto.length > LIMITES_NOTA.casilla)) {
      return `Cada casilla puede tener hasta ${LIMITES_NOTA.casilla} caracteres.`;
    }
  }
  return null;
}

/** Fijadas arriba; luego la última editada primero (como la base, `nota_orden_idx`). */
export function ordenarNotas(notas: readonly Nota[]): Nota[] {
  return [...notas].sort((a, b) => Number(b.fijada) - Number(a.fijada) || b.actualizadoEn.localeCompare(a.actualizadoEn) || a.id.localeCompare(b.id));
}

/** Cambio que llega en vivo: una nota nueva o editada, o una borrada (solo con su id). */
export type CambioNota = { tipo: "guardada"; nota: Nota } | { tipo: "borrada"; id: string };

export function aplicarCambio(notas: readonly Nota[], cambio: CambioNota): Nota[] {
  const sinElla = notas.filter((n) => n.id !== (cambio.tipo === "borrada" ? cambio.id : cambio.nota.id));
  return cambio.tipo === "borrada" ? sinElla : ordenarNotas([...sinElla, cambio.nota]);
}

/**
 * ¿Quién edita o borra esta nota? Su dueño siempre; una nota familiar, también
 * un adulto (Administrador o Miembro). Un Menor solo las suyas. Igual que las
 * políticas RLS de `nota`; aquí solo sirve para ocultar botones.
 */
export function puedeEditarNota(nota: Pick<Nota, "duenioId" | "visibilidad">, yo: string | null | undefined, rol: Rol | null | undefined): boolean {
  if (!yo) return false;
  if (nota.duenioId === yo) return true;
  return nota.visibilidad === "familiar" && esAdulto(rol);
}

/** Solo el dueño cambia si es Familiar o Personal (RN-05). */
export const puedeCambiarVisibilidad = (nota: Pick<Nota, "duenioId"> | null, yo: string | null | undefined): boolean =>
  !nota || nota.duenioId === yo;

/** "3 de 5" para una nota de casillas; null para una de texto. */
export function progresoCasillas(contenido: ContenidoNota): string | null {
  if (contenido.tipo !== "casillas" || contenido.casillas.length === 0) return null;
  return `${contenido.casillas.filter((c) => c.hecha).length} de ${contenido.casillas.length}`;
}

/** Primeras líneas para la tarjeta de la lista. */
export function resumenNota(contenido: ContenidoNota, maximo = 140): string {
  const texto = contenido.tipo === "texto"
    ? contenido.texto.trim().replace(/\s*\n\s*/g, " ")
    : contenido.casillas.filter((c) => !c.hecha).map((c) => c.texto).join(", ");
  return texto.length > maximo ? `${texto.slice(0, maximo - 1).trimEnd()}…` : texto;
}

/** Título que se muestra: el escrito o, si no hay, el principio de la nota. */
export function tituloVisible(n: Pick<Nota, "titulo" | "contenido">): string {
  if (n.titulo.trim()) return n.titulo;
  const r = n.contenido.tipo === "texto" ? n.contenido.texto.trim().split("\n")[0] : n.contenido.casillas[0]?.texto;
  return r ? (r.length > 60 ? `${r.slice(0, 59).trimEnd()}…` : r) : "Nota sin título";
}

/** "hace un momento", "hace 5 min", "hoy a las 9:30", "ayer", "12 de diciembre". */
export function haceCuanto(fecha: string | Date, ahora: Date = new Date()): string {
  const f = typeof fecha === "string" ? new Date(fecha) : fecha;
  const seg = Math.round((ahora.getTime() - f.getTime()) / 1000);
  if (seg < 60) return "hace un momento";
  if (seg < 3600) return `hace ${Math.floor(seg / 60)} min`;
  const mismoDia = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (mismoDia(f, ahora)) return `hoy a las ${f.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })}`;
  const ayer = new Date(ahora);
  ayer.setDate(ayer.getDate() - 1);
  if (mismoDia(f, ayer)) return "ayer";
  return f.toLocaleDateString("es-MX", { day: "numeric", month: "long", ...(f.getFullYear() !== ahora.getFullYear() ? { year: "numeric" } : {}) });
}

/** Para comparar sin acentos ni mayúsculas: "Clave" y "clavé" son lo mismo al buscar. */
const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");

/**
 * Notas que tienen el texto buscado en el título, el texto o alguna casilla, sin importar
 * acentos ni mayúsculas (SPEC 19). Sin texto, todas.
 */
export function buscarNotas<T extends Pick<Nota, "titulo" | "contenido">>(notas: readonly T[], texto: string): T[] {
  const buscado = normalizar(texto.trim());
  if (!buscado) return [...notas];
  return notas.filter((n) => {
    const partes = [n.titulo, ...(n.contenido.tipo === "texto" ? [n.contenido.texto] : n.contenido.casillas.map((c) => c.texto))];
    return partes.some((p) => normalizar(p).includes(buscado));
  });
}

/** Quién ve la nota, dicho en una frase (SPEC 19). */
export const quienLaVe = (n: Pick<Nota, "visibilidad">): string => (n.visibilidad === "familiar" ? "La ve toda la familia." : "Solo tú la ves.");
