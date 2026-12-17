import type { ConexionAccion } from "@kasa/compartido/navegacion";

/** Acción "Nota" del botón +: abre el formulario de una nota nueva. Archivo de la sección notas. */
export const agregarNota: ConexionAccion = { disponible: true, ruta: "/notas/nueva" };
