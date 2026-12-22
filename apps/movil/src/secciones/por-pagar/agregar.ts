import type { ConexionAccion } from "@kasa/compartido/navegacion";

/** Acción "Por pagar" del botón + (solo adultos): abre el formulario de una cuenta por pagar nueva (SPEC 11). */
export const agregarPago: ConexionAccion = { disponible: true, ruta: "/finanzas/por-pagar/nueva" };
