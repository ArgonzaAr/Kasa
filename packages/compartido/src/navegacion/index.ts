/**
 * Navegación de la app (especificación, sección 2), igual en móvil y web.
 * Aquí viven solo los nombres, rutas, íconos y textos; cada plataforma dibuja
 * su barra y conecta las acciones del + en su carpeta `src/secciones/<sección>`.
 */
import type { Rol } from "../dominio/roles";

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

export type ClaveAccion = "evento" | "lista" | "nota" | "gasto";

export interface AccionAgregar {
  clave: ClaveAccion;
  nombre: string;
  descripcion: string;
  icono: NombreIcono;
  /** Sección a la que lleva al guardar (y donde se avisa que llega pronto). */
  seccion: ClaveSeccion;
}

/** Las cuatro acciones del + (móvil) y de Agregar (web), en este orden. */
export const ACCIONES_AGREGAR: readonly AccionAgregar[] = [
  { clave: "evento", nombre: "Evento", descripcion: "Una cita, un pendiente o un cumpleaños", icono: "calendario", seccion: "calendario" },
  { clave: "lista", nombre: "Lista", descripcion: "Compras, tareas o lo que haga falta", icono: "listas", seccion: "listas" },
  { clave: "nota", nombre: "Nota", descripcion: "Algo que la familia debe saber", icono: "notas", seccion: "notas" },
  { clave: "gasto", nombre: "Gasto", descripcion: "Lo que se pagó y quién lo pagó", icono: "finanzas", seccion: "finanzas" },
];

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

/** Textos del estado vacío de las secciones que todavía no se construyen. */
export function textoPronto(seccion: Exclude<ClaveSeccion, "perfil">, rol?: Rol | null): { titulo: string; texto: string } {
  switch (seccion) {
    case "inicio":
      return { titulo: "El resumen del día llega pronto", texto: "Aquí verás lo que toca hoy: eventos, pendientes y pagos de la casa." };
    case "calendario":
      return { titulo: "El calendario llega pronto", texto: "Aquí verás los eventos y cumpleaños de la familia, y quién se encarga de cada uno." };
    case "listas":
      return { titulo: "Las listas llegan pronto", texto: "Aquí armarán juntos las compras, las tareas y lo que haga falta." };
    case "notas":
      return { titulo: "Las notas llegan pronto", texto: "Aquí dejarán avisos y recados para toda la familia." };
    case "finanzas":
      return rol === "menor"
        ? { titulo: "Tus finanzas llegan pronto", texto: "Aquí verás tu gasto diario, tus compras y tu mesada." }
        : { titulo: "Las finanzas llegan pronto", texto: "Aquí verán los gastos de la casa, lo que hay por pagar y quién le debe a quién." };
  }
}

/** Aviso corto de una acción del + que todavía no existe. */
export const AVISO_PRONTO = "Llega pronto";
