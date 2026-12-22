/**
 * Navegación de la app (especificación, sección 2), igual en móvil y web.
 * Aquí viven solo los nombres, rutas, íconos y textos; cada plataforma dibuja
 * su barra y conecta las acciones del + en su carpeta `src/secciones/<sección>`.
 */
export * from "./iconos";
import type { NombreIcono } from "./iconos";

export type ClaveSeccion = "inicio" | "calendario" | "listas" | "notas" | "finanzas" | "perfil";

export interface Seccion {
  clave: ClaveSeccion;
  nombre: string;
  /** Ruta de la sección; la misma en móvil y web. */
  ruta: `/${ClaveSeccion}`;
  icono: NombreIcono;
}

/** En el orden de la barra. En móvil el + va entre Listas y Notas. */
export const SECCIONES: readonly Seccion[] = [
  { clave: "inicio", nombre: "Inicio", ruta: "/inicio", icono: "inicio" },
  { clave: "calendario", nombre: "Calendario", ruta: "/calendario", icono: "calendario" },
  { clave: "listas", nombre: "Listas", ruta: "/listas", icono: "listas" },
  { clave: "notas", nombre: "Notas", ruta: "/notas", icono: "notas" },
  { clave: "finanzas", nombre: "Finanzas", ruta: "/finanzas", icono: "finanzas" },
  { clave: "perfil", nombre: "Perfil", ruta: "/perfil", icono: "perfil" },
];

/** Cuántas secciones van antes del botón + en la barra inferior del móvil. */
export const SECCIONES_ANTES_DEL_MAS = 3;

/** ¿La ruta actual pertenece a esta sección? (también sus pantallas internas). */
export function seccionDeRuta(ruta: string): ClaveSeccion | null {
  const s = SECCIONES.find((x) => ruta === x.ruta || ruta.startsWith(`${x.ruta}/`));
  if (s) return s.clave;
  // Mi familia e Invitar se abren desde Perfil.
  if (ruta === "/familia" || ruta.startsWith("/familia/")) return "perfil";
  return null;
}

export type ClaveAccion = "evento" | "lista" | "nota" | "gasto" | "pago" | "nuevaLista";

export interface AccionAgregar {
  clave: ClaveAccion;
  nombre: string;
  descripcion: string;
  icono: NombreIcono;
  /** Sección a la que lleva al guardar (y donde se avisa que llega pronto). */
  seccion: ClaveSeccion;
  /** Solo la ven los adultos (un Menor no tiene acceso a esa parte). */
  soloAdultos?: boolean;
  /** Va en el mosaico y se llena ahí mismo (SPEC 15); las demás abren su pantalla. */
  rapida?: boolean;
}

/** Las acciones del + (móvil) y de Agregar (web), en este orden. */
export const ACCIONES_AGREGAR: readonly AccionAgregar[] = [
  { clave: "evento", nombre: "Evento", descripcion: "Una cita, un pendiente o un cumpleaños", icono: "calendario", seccion: "calendario", rapida: true },
  { clave: "lista", nombre: "Artículo de lista", descripcion: "Lo que falta en una lista", icono: "listas", seccion: "listas", rapida: true },
  { clave: "nota", nombre: "Nota", descripcion: "Algo que la familia debe saber", icono: "notas", seccion: "notas", rapida: true },
  { clave: "gasto", nombre: "Gasto", descripcion: "Lo que se pagó y quién lo pagó", icono: "finanzas", seccion: "finanzas", rapida: true },
  { clave: "pago", nombre: "Por pagar", descripcion: "Un pago con fecha límite, como la luz", icono: "finanzas", seccion: "finanzas", soloAdultos: true },
  { clave: "nuevaLista", nombre: "Nueva lista", descripcion: "Compras, tareas o lo que haga falta", icono: "listas", seccion: "listas" },
];

/** Las acciones que ve cada rol: un Menor no ve las que son solo de adultos. */
export const accionesParaRol = <T extends Pick<AccionAgregar, "soloAdultos">>(acciones: readonly T[], esAdulto: boolean): T[] =>
  acciones.filter((a) => esAdulto || !a.soloAdultos);

/**
 * Cómo conecta cada plataforma una acción del +. Lo define la carpeta de la sección
 * (`src/secciones/<sección>/agregar.ts`), así Notas y Listas no tocan archivos comunes.
 */
export interface ConexionAccion {
  /** false mientras la sección no exista: se muestra "Llega pronto". */
  disponible: boolean;
  /** A dónde lleva al elegirla. Mientras no esté disponible, a la sección (que dice que llega pronto). */
  ruta: string;
}

/** Aviso corto de una acción del + que todavía no existe. */
export const AVISO_PRONTO = "Llega pronto";
