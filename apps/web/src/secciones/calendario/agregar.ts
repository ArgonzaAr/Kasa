import type { ConexionAccion } from "@kasa/compartido/navegacion";

/**
 * Acción "Evento" del botón +. Este archivo es de la sección calendario: solo lo edita quien
 * construya calendario. Cuando exista la pantalla para crear, cambia a
 * `{ disponible: true, ruta: "/calendario/nueva" }` (o la ruta que corresponda).
 * Mientras tanto lleva a la sección, que avisa que llega pronto.
 */
export const agregarEvento: ConexionAccion = { disponible: false, ruta: "/calendario" };
