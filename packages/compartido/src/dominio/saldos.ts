/**
 * Quién debe a quién y liquidaciones (RF-38, RF-39, SPEC 08), igual en móvil y web. Los
 * saldos los calcula la base (`saldos_familia`), neto por par: aquí solo se ordenan y se
 * dicen con palabras desde el punto de vista de quien mira.
 */
import { centavosDesdeTexto, dinero, formatear, type Moneda } from "../dinero";
import { MONTO_MAXIMO_CENTAVOS, diaDeGasto, nombrePersona, textoMonto } from "./gastos";
import { esAdulto, type Rol } from "./roles";

export interface Saldo {
  debeId: string;
  acreedorId: string;
  montoCentavos: number;
}

export interface Liquidacion {
  id: string;
  pagaId: string;
  recibeId: string;
  montoCentavos: number;
  moneda: Moneda;
  /** "AAAA-MM-DD", sin hora. */
  fecha: string;
  creadoPor: string | null;
  creadoEn: Date;
}

/** Lo que hay en el formulario de pago, como lo escribe la persona. */
export interface BorradorLiquidacion {
  pagaId: string;
  recibeId: string;
  monto: string;
  fecha: string;
}

type Personas = ReadonlyMap<string, { nombre: string }>;

/** Saldos y pagos son de adultos; un Menor no los ve (su dinero va en la SPEC 12). */
export const puedeVerSaldos = (rol: Rol | null | undefined): boolean => esAdulto(rol);

const pesos = (centavos: number) => formatear(dinero(centavos));

/** Primero los saldos en los que participo; luego, del más grande al más chico. */
export function ordenarSaldos(saldos: readonly Saldo[], yo: string): Saldo[] {
  const mio = (s: Saldo) => (s.debeId === yo || s.acreedorId === yo ? 0 : 1);
  return [...saldos].sort((a, b) => mio(a) - mio(b) || b.montoCentavos - a.montoCentavos || a.debeId.localeCompare(b.debeId) || a.acreedorId.localeCompare(b.acreedorId));
}

/**
 * "Ana le debe $200.00 a Luis", "Le debes $200.00 a Luis" o "Luis te debe $200.00" (RF-38).
 * En futuro, para avisar qué pasará al guardar un pago.
 */
export function textoSaldo(s: Saldo, yo: string, personas: Personas, tiempo: "presente" | "futuro" = "presente"): string {
  const monto = pesos(s.montoCentavos);
  const debe = nombrePersona(s.debeId, yo, personas);
  const acreedor = nombrePersona(s.acreedorId, yo, personas);
  const [tercera, segunda] = tiempo === "presente" ? ["debe", "debes"] : ["deberá", "deberás"];
  if (s.debeId === yo) return `Le ${segunda} ${monto} a ${acreedor}`;
  if (s.acreedorId === yo) return `${debe} te ${tercera} ${monto}`;
  return `${debe} le ${tercera} ${monto} a ${acreedor}`;
}

/** Lo que `a` le debe a `b`; negativo si es al revés. */
export function deudaEntre(saldos: readonly Saldo[], a: string, b: string): number {
  return saldos.reduce((t, s) => t + (s.debeId === a && s.acreedorId === b ? s.montoCentavos : s.debeId === b && s.acreedorId === a ? -s.montoCentavos : 0), 0);
}

/** Los saldos que quedan si se guarda un pago de `paga` a `recibe`. */
export function saldoDespuesDePago(saldos: readonly Saldo[], pagaId: string, recibeId: string, montoCentavos: number): Saldo | null {
  const queda = deudaEntre(saldos, pagaId, recibeId) - montoCentavos;
  if (queda === 0) return null;
  return queda > 0
    ? { debeId: pagaId, acreedorId: recibeId, montoCentavos: queda }
    : { debeId: recibeId, acreedorId: pagaId, montoCentavos: -queda };
}

/**
 * Si el pago es mayor que lo que se debe, el aviso antes de guardar: "Con esto, Luis te
 * deberá $50.00". null si no se paga de más.
 */
export function avisoPagoDeMas(o: { saldos: readonly Saldo[]; borrador: BorradorLiquidacion; yo: string; personas: Personas }): string | null {
  const { pagaId, recibeId } = o.borrador;
  const centavos = centavosDesdeTexto(o.borrador.monto);
  if (!pagaId || !recibeId || pagaId === recibeId || !centavos) return null;
  if (centavos <= deudaEntre(o.saldos, pagaId, recibeId)) return null;
  const despues = saldoDespuesDePago(o.saldos, pagaId, recibeId, centavos);
  return despues ? `Con esto, ${minuscula(textoSaldo(despues, o.yo, o.personas, "futuro"))}.` : null;
}

const minuscula = (t: string) => (t.startsWith("Le ") ? `le ${t.slice(3)}` : t);

/** El formulario vacío o, desde Registrar pago, lleno con el saldo completo de ese par. */
export function borradorLiquidacion(o: { yo: string; hoy: string; saldo?: Saldo | null }): BorradorLiquidacion {
  if (o.saldo) return { pagaId: o.saldo.debeId, recibeId: o.saldo.acreedorId, monto: textoMonto(o.saldo.montoCentavos), fecha: o.hoy };
  return { pagaId: o.yo, recibeId: "", monto: "", fecha: o.hoy };
}

/** El problema del formulario de pago en español, o null si se puede guardar. */
export function validarLiquidacion(b: BorradorLiquidacion, hoy: string): string | null {
  if (!b.pagaId) return "Elige quién pagó.";
  if (!b.recibeId) return "Elige a quién le pagó.";
  if (b.pagaId === b.recibeId) return "Quien paga y quien recibe deben ser personas distintas.";
  if (!b.monto.trim()) return "Escribe cuánto se pagó.";
  const centavos = centavosDesdeTexto(b.monto);
  if (centavos === null) return "Escribe el monto con números, por ejemplo 200 o 200.50.";
  if (centavos === 0) return "El monto debe ser mayor a cero.";
  if (centavos > MONTO_MAXIMO_CENTAVOS) return "El monto más grande que se puede registrar es $9,999,999.99.";
  if (Number.isNaN(diaDeGasto(b.fecha).getTime())) return "Elige la fecha del pago.";
  if (b.fecha > hoy) return "La fecha no puede ser futura.";
  return null;
}

/** "Ana le pagó $200.00 a Luis", "Le pagaste $200.00 a Luis" o "Luis te pagó $200.00". */
export function textoLiquidacion(l: Pick<Liquidacion, "pagaId" | "recibeId" | "montoCentavos">, yo: string, personas: Personas): string {
  const monto = pesos(l.montoCentavos);
  if (l.pagaId === yo) return `Le pagaste ${monto} a ${nombrePersona(l.recibeId, yo, personas)}`;
  if (l.recibeId === yo) return `${nombrePersona(l.pagaId, yo, personas)} te pagó ${monto}`;
  return `${nombrePersona(l.pagaId, yo, personas)} le pagó ${monto} a ${nombrePersona(l.recibeId, yo, personas)}`;
}

/** "Registró Ana" o "Lo registraste tú", en el historial. */
export const textoRegistro = (creadoPor: string | null, yo: string, personas: Personas): string | null =>
  !creadoPor ? null : creadoPor === yo ? "Lo registraste tú" : `Registró ${nombrePersona(creadoPor, yo, personas)}`;

/** Confirmación al borrar un pago, con cómo queda el saldo (RN-16). */
export function confirmacionBorrarLiquidacion(l: Liquidacion, saldos: readonly Saldo[], yo: string, personas: Personas): string {
  // Sin el pago, lo que paga le debe a recibe sube lo que se había pagado.
  const despues = saldoDespuesDePago(saldos, l.pagaId, l.recibeId, -l.montoCentavos);
  const queda = despues ? `${minuscula(textoSaldo(despues, yo, personas))}` : "quedan a mano";
  return `¿Borrar este pago? ${textoLiquidacion(l, yo, personas)}. Con eso, ${queda}. No se puede deshacer.`;
}

/** Los historiales, del pago más reciente al más antiguo. */
export const ordenarLiquidaciones = (ls: readonly Liquidacion[]): Liquidacion[] =>
  [...ls].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.getTime() - a.creadoEn.getTime() || a.id.localeCompare(b.id));

/**
 * A quién se ofrece en el formulario de pago: los adultos de la familia y, de quienes ya
 * salieron, solo quien tiene saldo pendiente.
 */
export function personasParaPagar(adultos: readonly string[], saldos: readonly Saldo[], personas: Personas, yo: string): { id: string; nombre: string }[] {
  const ids = new Set(adultos);
  for (const s of saldos) {
    ids.add(s.debeId);
    ids.add(s.acreedorId);
  }
  return [...ids].map((id) => ({ id, nombre: nombrePersona(id, yo, personas) })).sort((a, b) => (a.id === yo ? -1 : b.id === yo ? 1 : a.nombre.localeCompare(b.nombre, "es")));
}

/** Para la tarjeta de Finanzas: hasta tres saldos, los míos primero. */
export const saldosParaTarjeta = (saldos: readonly Saldo[], yo: string): Saldo[] => ordenarSaldos(saldos, yo).slice(0, 3);

export const TEXTO_A_MANO = "Están a mano";
