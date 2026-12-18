import type { ConexionAccion } from "@kasa/compartido/navegacion";

/** Acción "Evento" del botón +: abre el formulario de un evento nuevo. Archivo de la sección calendario. */
export const agregarEvento: ConexionAccion = { disponible: true, ruta: "/calendario/nuevo" };
