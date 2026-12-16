import type { ConexionAccion } from "@kasa/compartido/navegacion";

/**
 * Acción "Lista" del botón +. Este archivo es de la sección listas: solo lo edita quien
 * construya listas. Cuando exista la pantalla para crear, cambia a
 * `{ disponible: true, ruta: "/listas/nueva" }` (o la ruta que corresponda).
 * Mientras tanto lleva a la sección, que avisa que llega pronto.
 */
export const agregarLista: ConexionAccion = { disponible: false, ruta: "/listas" };
