/**
 * Cuentas por pagar (RF-30 a RF-33, RF-11, SPEC 11), igual en móvil y web. Pagar, repetir y
 * avisar lo hace la base; aquí van el estado con la fecha local, los textos y los borradores.
 */
import { centavosDesdeTexto, dinero, formatear, type Moneda } from "../dinero";
import { claveDia } from "./calendario";
import { MONTO_MAXIMO_CENTAVOS, diaDeGasto, textoMonto, type Categoria } from "./gastos";
import { esAdulto, type Rol } from "./roles";

export type EstadoCuentaPorPagar = "pendiente" | "pagada" | "vencida";
export type Repeticion = "mensual" | "bimestral" | "anual";

export interface CuentaPorPagar {
  id: string;
  nombre: string;
  montoCentavos: number;
  moneda: Moneda;
  /** "AAAA-MM-DD". */
  fechaLimite: string;
  regla: Repeticion | null;
  /** null = sin aviso. */
  avisoDias: number | null;
  estado: EstadoCuentaPorPagar;
  gastoId: string | null;
  pagadaPor: string | null;
  pagadaEn: string | null;
}

export interface BorradorCuentaPorPagar {
  nombre: string;
  monto: string;
  fechaLimite: string;
  regla: Repeticion | null;
  avisoDias: number | null;
}

export interface BorradorPago {
  pagoId: string;
  fecha: string;
  monto: string;
  cuentaId: string | null;
  registrarGasto: boolean;
  categoriaId: string | null;
}

export const LARGO_NOMBRE_POR_PAGAR = 60;

export const REPETICIONES: readonly { valor: Repeticion | null; texto: string }[] = [
  { valor: null, texto: "No se repite" },
  { valor: "mensual", texto: "Cada mes" },
  { valor: "bimestral", texto: "Cada 2 meses" },
  { valor: "anual", texto: "Cada año" },
];

export const AVISOS_PAGO: readonly { valor: number | null; texto: string }[] = [
  { valor: null, texto: "Sin aviso" },
  { valor: 0, texto: "El mismo día" },
  { valor: 1, texto: "1 día antes" },
  { valor: 3, texto: "3 días antes" },
  { valor: 7, texto: "1 semana antes" },
];

/** Cuentas por pagar son de adultos; un Menor no las ve. */
export const puedeVerPorPagar = (rol: Rol | null | undefined): boolean => esAdulto(rol);

/** El estado con la fecha local: una pendiente con fecha pasada ya es Vencida, aunque la base no haya corrido. */
export function estadoEfectivo(c: Pick<CuentaPorPagar, "estado" | "fechaLimite">, hoy: string): EstadoCuentaPorPagar {
  if (c.estado === "pagada") return "pagada";
  return c.fechaLimite < hoy ? "vencida" : "pendiente";
}

const diasEntre = (desde: string, hasta: string) => Math.round((diaDeGasto(hasta).getTime() - diaDeGasto(desde).getTime()) / 86_400_000);
const fechaCorta = (f: string) => diaDeGasto(f).toLocaleDateString("es-MX", { day: "numeric", month: "long" });

/** "Vence mañana", "Vence el 20 de diciembre", "Venció hace 2 días" o "Pagada el 18 de diciembre". */
export function textoVencimiento(c: Pick<CuentaPorPagar, "estado" | "fechaLimite" | "pagadaEn">, hoy: string): string {
  const estado = estadoEfectivo(c, hoy);
  if (estado === "pagada") return c.pagadaEn ? `Pagada el ${fechaCorta(c.pagadaEn)}` : "Pagada";
  const dias = diasEntre(hoy, c.fechaLimite);
  if (estado === "vencida") return dias === -1 ? "Venció ayer" : `Venció hace ${-dias} días`;
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return `Vence el ${fechaCorta(c.fechaLimite)}`;
}

export const textoRepeticion = (r: Repeticion | null): string | null => REPETICIONES.find((x) => x.valor === r && r !== null)?.texto ?? null;

/** "Luz, $620.00. Vencida. Venció ayer. Cada mes": lo que se lee de una fila, sin depender del rojo. */
export function detalleCuentaPorPagar(c: CuentaPorPagar, hoy: string): string {
  const estado = estadoEfectivo(c, hoy);
  return [estado === "vencida" ? "Vencida" : null, textoVencimiento(c, hoy), textoRepeticion(c.regla)].filter(Boolean).join(". ");
}

const ordenar = (cs: CuentaPorPagar[]) => cs.sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite) || a.nombre.localeCompare(b.nombre, "es"));

/** Vencidas, pendientes por fecha, y pagadas de los últimos 60 días (la más reciente primero). */
export function agruparPorPagar(cs: readonly CuentaPorPagar[], hoy: string): { vencidas: CuentaPorPagar[]; pendientes: CuentaPorPagar[]; pagadas: CuentaPorPagar[] } {
  const desde = claveDia(new Date(diaDeGasto(hoy).getTime() - 60 * 86_400_000));
  return {
    vencidas: ordenar(cs.filter((c) => estadoEfectivo(c, hoy) === "vencida")),
    pendientes: ordenar(cs.filter((c) => estadoEfectivo(c, hoy) === "pendiente")),
    pagadas: cs.filter((c) => c.estado === "pagada" && (c.pagadaEn ?? "") >= desde).sort((a, b) => (b.pagadaEn ?? "").localeCompare(a.pagadaEn ?? "")),
  };
}

/** Para Inicio (RF-11): lo vencido y lo que vence en 7 días, hasta 5, y cuántas más. */
export function resumenParaInicio(cs: readonly CuentaPorPagar[], hoy: string, maximo = 5): { visibles: CuentaPorPagar[]; mas: number } {
  const limite = claveDia(new Date(diaDeGasto(hoy).getTime() + 7 * 86_400_000));
  const todas = ordenar(cs.filter((c) => c.estado !== "pagada" && c.fechaLimite <= limite));
  return { visibles: todas.slice(0, maximo), mas: Math.max(0, todas.length - maximo) };
}

export const montoPorPagar = (c: Pick<CuentaPorPagar, "montoCentavos" | "moneda">): string => formatear(dinero(c.montoCentavos, c.moneda));

// Formularios --------------------------------------------------------------------------------------

export const cuentaPorPagarNueva = (hoy: string): BorradorCuentaPorPagar => ({ nombre: "", monto: "", fechaLimite: hoy, regla: null, avisoDias: 1 });

export const borradorDeCuentaPorPagar = (c: CuentaPorPagar): BorradorCuentaPorPagar => ({
  nombre: c.nombre, monto: textoMonto(c.montoCentavos), fechaLimite: c.fechaLimite, regla: c.regla, avisoDias: c.avisoDias,
});

function problemaDeMonto(monto: string): string | null {
  if (!monto.trim()) return "Escribe cuánto hay que pagar.";
  const c = centavosDesdeTexto(monto);
  if (c === null) return "Escribe el monto con números, por ejemplo 620 o 620.50.";
  if (c === 0) return "El monto debe ser mayor a cero.";
  if (c > MONTO_MAXIMO_CENTAVOS) return "El monto más grande que se puede registrar es $9,999,999.99.";
  return null;
}

/** El problema del formulario en español, o null. La fecha límite puede ser pasada (algo ya vencido). */
export function validarCuentaPorPagar(b: BorradorCuentaPorPagar): string | null {
  const nombre = b.nombre.trim();
  if (!nombre) return "Escribe qué hay que pagar, por ejemplo Luz.";
  if (nombre.length > LARGO_NOMBRE_POR_PAGAR) return `El nombre puede tener hasta ${LARGO_NOMBRE_POR_PAGAR} caracteres.`;
  const monto = problemaDeMonto(b.monto);
  if (monto) return monto;
  if (Number.isNaN(diaDeGasto(b.fechaLimite).getTime())) return "Elige la fecha límite.";
  return null;
}

/** Al pagar: pagué yo, hoy, el monto de la cuenta, sin cuenta, registrando el gasto en Casa (u Otros). */
export function borradorDePago(o: { yo: string; cuenta: CuentaPorPagar; categorias: readonly Categoria[]; hoy: string }): BorradorPago {
  const categoria = o.categorias.find((c) => c.nombre === "Casa") ?? o.categorias.find((c) => c.nombre === "Otros");
  return { pagoId: o.yo, fecha: o.hoy, monto: textoMonto(o.cuenta.montoCentavos), cuentaId: null, registrarGasto: true, categoriaId: categoria?.id ?? null };
}

export function validarPago(b: BorradorPago, hoy: string): string | null {
  if (!b.pagoId) return "Elige quién pagó.";
  const monto = problemaDeMonto(b.monto);
  if (monto) return monto;
  if (Number.isNaN(diaDeGasto(b.fecha).getTime())) return "Elige la fecha del pago.";
  if (b.fecha > hoy) return "La fecha no puede ser futura.";
  return null;
}

/** "Se creará la de enero: 20 de enero, $620.00". Lo que pasa al pagar una que se repite. */
export function textoSiguiente(c: CuentaPorPagar): string | null {
  return c.regla ? `Al pagarla se crea la siguiente, ${textoRepeticion(c.regla)?.toLowerCase()}, por ${montoPorPagar(c)}.` : null;
}

export const confirmacionDeshacerPago = (c: Pick<CuentaPorPagar, "nombre" | "gastoId" | "regla">): string =>
  ["¿Deshacer el pago de " + c.nombre + "?", c.gastoId ? "Se borra el gasto que se registró." : null,
    c.regla ? "La siguiente se borra si nadie la ha cambiado." : null, "No se puede deshacer."].filter(Boolean).join(" ");

export const confirmacionBorrarPorPagar = (nombre: string): string => `¿Borrar ${nombre}? No se puede deshacer.`;

/** Las cuentas sin pagar por su fecha límite ("AAAA-MM-DD"), para marcarlas en el Calendario (SPEC 17). */
export function pagosPorDia<T extends Pick<CuentaPorPagar, "estado" | "fechaLimite">>(cuentas: readonly T[]): Map<string, T[]> {
  const dias = new Map<string, T[]>();
  for (const c of cuentas) if (c.estado !== "pagada") dias.set(c.fechaLimite, [...(dias.get(c.fechaLimite) ?? []), c]);
  return dias;
}
