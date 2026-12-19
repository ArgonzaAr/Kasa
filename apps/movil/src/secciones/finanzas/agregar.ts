import type { ConexionAccion } from "@kasa/compartido/navegacion";

/** Acción "Gasto" del botón +: abre el formulario de un gasto nuevo. Archivo de la sección finanzas. */
export const agregarGasto: ConexionAccion = { disponible: true, ruta: "/finanzas/nuevo" };
