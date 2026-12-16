import { ACCIONES_AGREGAR, type AccionAgregar, type ClaveAccion, type ConexionAccion } from "@kasa/compartido/navegacion";
import { agregarEvento } from "../secciones/calendario/agregar";
import { agregarLista } from "../secciones/listas/agregar";
import { agregarNota } from "../secciones/notas/agregar";
import { agregarGasto } from "../secciones/finanzas/agregar";

/**
 * Punto único donde se juntan las acciones del +. No se edita para conectar una
 * sección: cada una cambia su propio `src/secciones/<sección>/agregar.ts`.
 */
const conexiones: Record<ClaveAccion, ConexionAccion> = {
  evento: agregarEvento,
  lista: agregarLista,
  nota: agregarNota,
  gasto: agregarGasto,
};

export type AccionConectada = AccionAgregar & ConexionAccion;

export const accionesAgregar: readonly AccionConectada[] = ACCIONES_AGREGAR.map((a) => ({ ...a, ...conexiones[a.clave] }));
