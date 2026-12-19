/**
 * Finanzas personales (RF-42, RF-43, SPEC 13), igual en móvil y web. Solo las ve su dueño
 * (RN-06). Los montos son centavos enteros, siempre positivos: el signo lo da el tipo. La
 * fecha es un día ("2026-12-18"), no un momento: no cambia con la zona horaria.
 */
import { centavosDesdeTexto, dinero, formatear, type Moneda } from "../dinero";
import { claveDia, leerFecha, textoDia, textoMes } from "./calendario";

export type TipoMovimiento = "ingreso" | "gasto";

export interface MovimientoPersonal {
  id: string;
  tipo: TipoMovimiento;
  /** Clave de la categoría ("comida", "sueldo"…). null o desconocida = Otros. */
  categoria: string | null;
  montoCentavos: number;
  moneda: Moneda;
  /** "AAAA-MM-DD", sin hora. */
  fecha: string;
  nota: string | null;
  creadoEn: Date;
}

/** Lo que hay en el formulario, como lo escribe la persona. */
export interface BorradorMovimiento {
  tipo: TipoMovimiento;
  monto: string;
  categoria: string;
  fecha: string;
  nota: string;
}

export interface ResumenPersonal {
  ingresosCentavos: number;
  gastosCentavos: number;
  diferenciaCentavos: number;
}

export const nombreTipoMovimiento: Record<TipoMovimiento, string> = { gasto: "Gasto", ingreso: "Ingreso" };

const OTROS = "otros";
/** Fijas. Se guarda la clave; el nombre puede cambiar sin tocar los datos. */
export const CATEGORIAS_PERSONALES: Record<TipoMovimiento, readonly { clave: string; nombre: string }[]> = {
  gasto: [
    { clave: "comida", nombre: "Comida" },
    { clave: "casa", nombre: "Casa" },
    { clave: "transporte", nombre: "Transporte" },
    { clave: "escuela", nombre: "Escuela" },
    { clave: "salud", nombre: "Salud" },
    { clave: OTROS, nombre: "Otros" },
  ],
  ingreso: [
    { clave: "sueldo", nombre: "Sueldo" },
    { clave: "negocio", nombre: "Negocio" },
    { clave: "regalo", nombre: "Regalo" },
    { clave: OTROS, nombre: "Otros" },
  ],
};

export const LARGO_NOTA_MOVIMIENTO = 200;
/** $9,999,999.99, el mismo tope que pone la base. */
const MONTO_MAXIMO = 999_999_999;

const claveCategoria = (tipo: TipoMovimiento, clave: string | null): string =>
  CATEGORIAS_PERSONALES[tipo].some((c) => c.clave === clave) ? clave! : OTROS;

export const nombreCategoriaPersonal = (tipo: TipoMovimiento, clave: string | null): string =>
  CATEGORIAS_PERSONALES[tipo].find((c) => c.clave === claveCategoria(tipo, clave))!.nombre;

// Formulario ------------------------------------------------------------------------------

/** Valores por defecto: un gasto de hoy en Otros. Solo falta el monto. */
export const movimientoNuevo = (hoy: string): BorradorMovimiento => ({ tipo: "gasto", monto: "", categoria: OTROS, fecha: hoy, nota: "" });

/** Cambiar entre Gasto e Ingreso cambia las categorías: se elige Otros y lo demás se conserva. */
export const conTipo = (b: BorradorMovimiento, tipo: TipoMovimiento): BorradorMovimiento =>
  b.tipo === tipo ? b : { ...b, tipo, categoria: OTROS };

export const borradorDeMovimiento = (m: MovimientoPersonal): BorradorMovimiento => ({
  tipo: m.tipo,
  monto: `${Math.floor(m.montoCentavos / 100)}.${String(m.montoCentavos % 100).padStart(2, "0")}`,
  categoria: claveCategoria(m.tipo, m.categoria),
  fecha: m.fecha,
  nota: m.nota ?? "",
});

/** La fecha como día del dispositivo, para mostrarla. Inválida si no es un día del calendario. */
function dia(fecha: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return new Date(NaN);
  const d = leerFecha(fecha, "12:00");
  return claveDia(d) === fecha ? d : new Date(NaN);
}

/** El problema del formulario en español, o null si se puede guardar. `hoy` es el día local del dispositivo. */
export function validarMovimiento(b: BorradorMovimiento, hoy: string): string | null {
  if (!b.monto.trim()) return "Escribe el monto.";
  const centavos = centavosDesdeTexto(b.monto);
  if (centavos === null) return "Escribe el monto con números, por ejemplo 850 o 85.50.";
  if (centavos === 0) return "El monto debe ser mayor a cero.";
  if (centavos > MONTO_MAXIMO) return "El monto más grande que se puede registrar es $9,999,999.99.";
  if (Number.isNaN(dia(b.fecha).getTime())) return "Elige la fecha.";
  if (b.fecha > hoy) return "La fecha no puede ser futura.";
  if (b.nota.trim().length > LARGO_NOTA_MOVIMIENTO) return `La nota puede tener hasta ${LARGO_NOTA_MOVIMIENTO} caracteres.`;
  return null;
}

// Meses -----------------------------------------------------------------------------------
// TODO(SPEC 13, paso 6): cambiar estas cuatro por mesDe, sumarMeses, rangoDelMes y
// textoMesGastos de la SPEC 07 cuando esté en main. Llevan otro nombre para no chocar.

const primerDiaDe = (mes: string, n = 0) => new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1);
/** "2026-12-18" → "2026-12". */
export const mesPersonalDe = (fecha: string): string => fecha.slice(0, 7);
/** El mes que está a `n` meses: ("2026-12", 1) → "2027-01". */
export const moverMesPersonal = (mes: string, n: number): string => mesPersonalDe(claveDia(primerDiaDe(mes, n)));
/** Del día 1 (incluido) al día 1 del mes siguiente (sin incluir). */
export const limitesMesPersonal = (mes: string): { desde: string; hasta: string } => ({ desde: `${mes}-01`, hasta: `${moverMesPersonal(mes, 1)}-01` });
/** "diciembre de 2026". */
export const textoMesPersonal = (mes: string): string => textoMes(primerDiaDe(mes));

// Ver y sumar --------------------------------------------------------------------------------

/** "Viernes, 18 de diciembre", con el año si no es el actual. */
export function textoFechaMovimiento(fecha: string, hoy: Date): string {
  const t = textoDia(dia(fecha), hoy);
  return t.charAt(0).toLocaleUpperCase("es") + t.slice(1);
}

/** "+$500.00" o "−$85.50". La fila también dice en texto si es ingreso o gasto. */
export const montoConSigno = (m: Pick<MovimientoPersonal, "tipo" | "montoCentavos" | "moneda">): string =>
  `${m.tipo === "ingreso" ? "+" : "−"}${formatear(dinero(m.montoCentavos, m.moneda))}`;

/** "Gasto. Café con Beto". */
export const detalleMovimiento = (m: MovimientoPersonal): string => [nombreTipoMovimiento[m.tipo], m.nota].filter(Boolean).join(". ");

/** Del día más reciente al más antiguo; en cada día, primero lo último que se registró. */
export function movimientosPorDia(movimientos: readonly MovimientoPersonal[]): { fecha: string; movimientos: MovimientoPersonal[] }[] {
  const dias = new Map<string, MovimientoPersonal[]>();
  const orden = [...movimientos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.getTime() - a.creadoEn.getTime() || a.id.localeCompare(b.id));
  for (const m of orden) dias.set(m.fecha, [...(dias.get(m.fecha) ?? []), m]);
  return [...dias].map(([fecha, suyos]) => ({ fecha, movimientos: suyos }));
}

/** Ingresos, gastos y diferencia de los movimientos que se ven (RF-43). */
export function resumirPersonal(movimientos: readonly MovimientoPersonal[]): ResumenPersonal {
  const suma = (tipo: TipoMovimiento) => movimientos.reduce((t, m) => (m.tipo === tipo ? t + m.montoCentavos : t), 0);
  const ingresosCentavos = suma("ingreso");
  const gastosCentavos = suma("gasto");
  return { ingresosCentavos, gastosCentavos, diferenciaCentavos: ingresosCentavos - gastosCentavos };
}

/** La diferencia con palabras, para no depender del signo ni del color. */
export function textoDiferencia(centavos: number): string {
  if (centavos === 0) return "Saliste a mano";
  const monto = formatear(dinero(Math.abs(centavos)));
  return centavos > 0 ? `Te quedan ${monto}` : `Gastaste ${monto} más de lo que entró`;
}
