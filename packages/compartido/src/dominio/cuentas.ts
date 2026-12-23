/**
 * Cuentas compartidas (RF-34 a RF-36, SPEC 10), igual en móvil y web. El saldo lo calcula la
 * base (`saldos_cuentas`, RN-13); aquí van los borradores, sus validaciones y los textos.
 */
import { centavosDesdeTexto, dinero, formatear, type Moneda } from "../dinero";
import { MONTO_MAXIMO_CENTAVOS, diaDeGasto } from "./gastos";
import { esAdulto, type Rol } from "./roles";

export type TipoMovimientoCuenta = "deposito" | "retiro" | "transferencia_entrada" | "transferencia_salida";

export interface CuentaCompartida {
  id: string;
  nombre: string;
  banco: string | null;
  ultimos4: string | null;
  saldoInicialCentavos: number;
  /** Cuánto quieren juntar en la cuenta (SPEC 23), o null sin meta. */
  metaCentavos: number | null;
  moneda: Moneda;
}

export interface MovimientoCuenta {
  id: string;
  cuentaId: string;
  tipo: TipoMovimientoCuenta;
  montoCentavos: number;
  /** "AAAA-MM-DD". */
  fecha: string;
  nota: string | null;
  /** El gasto que lo creó (RN-13): no se borra desde la cuenta. */
  gastoId: string | null;
  transferenciaId: string | null;
  creadoEn: Date;
}

export interface BorradorCuenta {
  nombre: string;
  banco: string;
  ultimos4: string;
  saldoInicial: string;
  /** Vacío: sin meta. */
  meta: string;
}

export interface BorradorMovimientoCuenta {
  tipo: "deposito" | "retiro" | "transferencia";
  monto: string;
  /** Solo en transferencias. */
  destinoId: string;
  fecha: string;
  nota: string;
}

export const LARGO_NOMBRE_CUENTA = 40;
export const LARGO_NOTA_MOVIMIENTO_CUENTA = 200;

/** Cuentas y movimientos son de adultos; un Menor no los ve. */
export const puedeVerCuentas = (rol: Rol | null | undefined): boolean => esAdulto(rol);

export const cuentaNueva = (): BorradorCuenta => ({ nombre: "", banco: "", ultimos4: "", saldoInicial: "", meta: "" });

export const borradorDeCuenta = (c: CuentaCompartida): BorradorCuenta => ({
  nombre: c.nombre, banco: c.banco ?? "", ultimos4: c.ultimos4 ?? "", saldoInicial: (c.saldoInicialCentavos / 100).toFixed(2),
  meta: c.metaCentavos === null ? "" : (c.metaCentavos / 100).toFixed(2),
});

/** El problema del formulario de cuenta en español, o null. Nunca se aceptan más de 4 dígitos (RF-34). */
export function validarCuenta(b: BorradorCuenta): string | null {
  const nombre = b.nombre.trim();
  if (!nombre) return "Escribe el nombre de la cuenta, por ejemplo Nómina.";
  if (nombre.length > LARGO_NOMBRE_CUENTA) return `El nombre puede tener hasta ${LARGO_NOMBRE_CUENTA} caracteres.`;
  if (b.banco.trim().length > LARGO_NOMBRE_CUENTA) return `El banco puede tener hasta ${LARGO_NOMBRE_CUENTA} caracteres.`;
  if (b.ultimos4.trim() && !/^\d{4}$/.test(b.ultimos4.trim())) return "Escribe solo los últimos 4 dígitos. Nunca el número completo ni la CLABE.";
  if (b.saldoInicial.trim()) {
    const c = centavosDesdeTexto(b.saldoInicial);
    if (c === null) return "Escribe el saldo con números, por ejemplo 10000 o 2500.50.";
    if (c > MONTO_MAXIMO_CENTAVOS) return "El saldo más grande que se puede registrar es $9,999,999.99.";
  }
  if (b.meta.trim()) {
    const c = centavosDesdeTexto(b.meta);
    if (c === null) return "Escribe la meta con números, por ejemplo 20000.";
    if (c === 0) return "La meta debe ser mayor a cero. Para no tener meta, deja el campo vacío.";
    if (c > MONTO_MAXIMO_CENTAVOS) return "La meta más grande que se puede registrar es $9,999,999.99.";
  }
  return null;
}

export const movimientoDeCuentaNuevo = (tipo: BorradorMovimientoCuenta["tipo"], hoy: string): BorradorMovimientoCuenta => ({ tipo, monto: "", destinoId: "", fecha: hoy, nota: "" });

/** El problema del formulario de movimiento en español, o null. `hoy` es el día local. */
export function validarMovimientoCuenta(b: BorradorMovimientoCuenta, hoy: string, origenId?: string): string | null {
  if (!b.monto.trim()) return "Escribe el monto.";
  const c = centavosDesdeTexto(b.monto);
  if (c === null) return "Escribe el monto con números, por ejemplo 500 o 500.50.";
  if (c === 0) return "El monto debe ser mayor a cero.";
  if (c > MONTO_MAXIMO_CENTAVOS) return "El monto más grande que se puede registrar es $9,999,999.99.";
  if (b.tipo === "transferencia") {
    if (!b.destinoId) return "Elige a qué cuenta pasa el dinero.";
    if (b.destinoId === origenId) return "Elige dos cuentas distintas.";
  }
  if (Number.isNaN(diaDeGasto(b.fecha).getTime())) return "Elige la fecha.";
  if (b.fecha > hoy) return "La fecha no puede ser futura.";
  if (b.nota.trim().length > LARGO_NOTA_MOVIMIENTO_CUENTA) return `La nota puede tener hasta ${LARGO_NOTA_MOVIMIENTO_CUENTA} caracteres.`;
  return null;
}

/** ¿Suma o resta en el saldo? */
export const sumaAlSaldo = (t: TipoMovimientoCuenta): boolean => t === "deposito" || t === "transferencia_entrada";

const NOMBRE_TIPO: Record<TipoMovimientoCuenta, string> = {
  deposito: "Depósito",
  retiro: "Retiro",
  transferencia_entrada: "Transferencia recibida",
  transferencia_salida: "Transferencia enviada",
};

/** "Retiro de $620.00": el signo se dice con palabras, no solo con color. Un retiro de gasto dice "Gasto". */
export function textoMovimiento(m: Pick<MovimientoCuenta, "tipo" | "montoCentavos" | "gastoId">): string {
  const nombre = m.gastoId ? "Gasto" : NOMBRE_TIPO[m.tipo];
  return `${nombre} de ${formatear(dinero(m.montoCentavos))}`;
}

/** "+$2,000.00" o "−$620.00", para la columna del monto. */
export const montoDeMovimiento = (m: Pick<MovimientoCuenta, "tipo" | "montoCentavos">): string =>
  `${sumaAlSaldo(m.tipo) ? "+" : "−"}${formatear(dinero(m.montoCentavos))}`;

/** "•••• 1234", o null sin dígitos. */
export const textoUltimos4 = (u: string | null | undefined): string | null => (u ? `•••• ${u}` : null);

/** "Nómina •••• 1234". */
export const nombreCuenta = (c: Pick<CuentaCompartida, "nombre" | "ultimos4">): string =>
  [c.nombre, textoUltimos4(c.ultimos4)].filter(Boolean).join(" ");

/** "$11,500.00" o "−$120.00, en números rojos". */
export function textoSaldoCuenta(centavos: number): string {
  return centavos < 0 ? `−${formatear(dinero(-centavos))}, en números rojos` : formatear(dinero(centavos));
}

export const sumarSaldos = (saldos: ReadonlyMap<string, number>): number => [...saldos.values()].reduce((t, s) => t + s, 0);

/** Del día más reciente al más antiguo; en cada día, primero lo último que se registró. */
export function movimientosDeCuentaPorDia(movs: readonly MovimientoCuenta[]): { fecha: string; movimientos: MovimientoCuenta[] }[] {
  const dias = new Map<string, MovimientoCuenta[]>();
  const ordenados = [...movs].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.getTime() - a.creadoEn.getTime() || a.id.localeCompare(b.id));
  for (const m of ordenados) dias.set(m.fecha, [...(dias.get(m.fecha) ?? []), m]);
  return [...dias].map(([fecha, movimientos]) => ({ fecha, movimientos }));
}

/** Confirmación al borrar una cuenta: qué pasa con sus movimientos y sus gastos. */
export function confirmacionBorrarCuenta(nombre: string, movimientos: number): string {
  const movs = movimientos === 1 ? "su movimiento" : `sus ${movimientos} movimientos`;
  return `¿Borrar la cuenta ${nombre}? Se borran ${movimientos ? movs : "sus datos"}. Los gastos pagados desde ella se quedan, sin cuenta. No se puede deshacer.`;
}

/** Confirmación al borrar un movimiento a mano; una transferencia se borra entera. */
export const confirmacionBorrarMovimiento = (m: Pick<MovimientoCuenta, "tipo" | "montoCentavos" | "gastoId" | "transferenciaId">): string =>
  m.transferenciaId
    ? `¿Borrar esta transferencia de ${formatear(dinero(m.montoCentavos))}? Se quita de las dos cuentas. No se puede deshacer.`
    : `¿Borrar este ${textoMovimiento(m).toLowerCase()}? No se puede deshacer.`;

/** Lo que dice el detalle de un gasto pagado desde una cuenta. */
export const textoPagadoDesde = (c: Pick<CuentaCompartida, "nombre" | "ultimos4">): string => `Pagado desde ${nombreCuenta(c)}`;

export interface AvanceMeta {
  /** De 0 a 100, redondeado hacia abajo: 100 solo al llegar. */
  porcentaje: number;
  cumplida: boolean;
  /** Lo que falta para llegar; 0 si ya llegaron. */
  faltanCentavos: number;
}

/** Cuánto lleva una cuenta de su meta (SPEC 23). El avance es el saldo (RN-13). */
export function avanceDeMeta(saldoCentavos: number, metaCentavos: number): AvanceMeta {
  const cumplida = saldoCentavos >= metaCentavos;
  const porcentaje = cumplida ? 100 : Math.max(0, Math.floor((saldoCentavos * 100) / metaCentavos));
  return { porcentaje, cumplida, faltanCentavos: cumplida ? 0 : metaCentavos - Math.max(0, saldoCentavos) };
}

/** "62 % de la meta de $20,000.00" o "Llegaron a la meta de $20,000.00"; también nombra la barra. */
export function textoAvanceMeta(saldoCentavos: number, metaCentavos: number): string {
  const meta = formatear(dinero(metaCentavos));
  const a = avanceDeMeta(saldoCentavos, metaCentavos);
  return a.cumplida ? `Llegaron a la meta de ${meta}` : `${a.porcentaje} % de la meta de ${meta}`;
}

/** "Faltan $7,600.00", o null si ya llegaron. */
export function textoFaltaMeta(saldoCentavos: number, metaCentavos: number): string | null {
  const a = avanceDeMeta(saldoCentavos, metaCentavos);
  return a.cumplida ? null : `Faltan ${formatear(dinero(a.faltanCentavos))}`;
}

/** Lo que agrega el renglón de una cuenta con meta: "meta $20,000.00, 62 %" o "meta cumplida". */
export function textoMetaCorta(saldoCentavos: number, metaCentavos: number): string {
  const a = avanceDeMeta(saldoCentavos, metaCentavos);
  return a.cumplida ? "meta cumplida" : `meta ${formatear(dinero(metaCentavos))}, ${a.porcentaje} %`;
}
