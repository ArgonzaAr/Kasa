import type { ConexionAccion } from "@kasa/compartido/navegacion";

/**
 * Acción "Gasto" del botón +. Este archivo es de la sección finanzas: solo lo edita quien
 * construya finanzas. Cuando exista la pantalla para crear, cambia a
 * `{ disponible: true, ruta: "/finanzas/nueva" }` (o la ruta que corresponda).
 * Mientras tanto lleva a la sección, que avisa que llega pronto.
 */
export const agregarGasto: ConexionAccion = { disponible: false, ruta: "/finanzas" };
