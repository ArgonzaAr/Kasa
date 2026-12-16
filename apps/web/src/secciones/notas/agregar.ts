import type { ConexionAccion } from "@kasa/compartido/navegacion";

/**
 * Acción "Nota" del botón +. Este archivo es de la sección notas: solo lo edita quien
 * construya notas. Cuando exista la pantalla para crear, cambia a
 * `{ disponible: true, ruta: "/notas/nueva" }` (o la ruta que corresponda).
 * Mientras tanto lleva a la sección, que avisa que llega pronto.
 */
export const agregarNota: ConexionAccion = { disponible: false, ruta: "/notas" };
