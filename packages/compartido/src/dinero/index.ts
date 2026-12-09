/**
 * Dinero en centavos enteros con su moneda (RN-08, ADR-005).
 * Nunca se usan decimales de punto flotante para montos.
 */
export const MONEDAS_V1 = ["MXN"] as const;
export type Moneda = (typeof MONEDAS_V1)[number];

export interface Dinero {
  readonly centavos: number;
  readonly moneda: Moneda;
}

function validarCentavos(c: number): number {
  if (!Number.isSafeInteger(c)) throw new RangeError(`Los centavos deben ser un entero seguro: ${c}`);
  return c;
}

export function dinero(centavos: number, moneda: Moneda = "MXN"): Dinero {
  return { centavos: validarCentavos(centavos), moneda };
}

function mismaMoneda(a: Dinero, b: Dinero): void {
  if (a.moneda !== b.moneda) throw new Error(`No se suman monedas distintas: ${a.moneda} y ${b.moneda}`);
}

export function sumar(a: Dinero, b: Dinero): Dinero {
  mismaMoneda(a, b);
  return dinero(a.centavos + b.centavos, a.moneda);
}

export function restar(a: Dinero, b: Dinero): Dinero {
  mismaMoneda(a, b);
  return dinero(a.centavos - b.centavos, a.moneda);
}

export function total(montos: readonly Dinero[], moneda: Moneda = "MXN"): Dinero {
  return montos.reduce((acc, m) => sumar(acc, m), dinero(0, moneda));
}

/**
 * Convierte lo que escribe la persona ("1,234.50", "$85", "85.5") a centavos,
 * sin pasar por flotante. Devuelve null si el texto no es un monto válido.
 */
export function centavosDesdeTexto(texto: string): number | null {
  const limpio = texto.trim().replace(/^\$\s*/, "").replace(/,/g, "");
  const m = /^(\d+)(?:\.(\d{0,2}))?$/.exec(limpio);
  if (!m?.[1]) return null;
  const pesos = Number(m[1]);
  const dec = (m[2] ?? "").padEnd(2, "0");
  const c = pesos * 100 + Number(dec);
  return Number.isSafeInteger(c) ? c : null;
}

const formateadores = new Map<Moneda, Intl.NumberFormat>();

/** Formato es-MX: $1,234.50. Toda pantalla usa este formateador. */
export function formatear(d: Dinero): string {
  let f = formateadores.get(d.moneda);
  if (!f) {
    f = new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: d.moneda,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    formateadores.set(d.moneda, f);
  }
  // Intl recibe pesos; dividir entre 100 solo para mostrar es exacto con 2 decimales.
  return f.format(d.centavos / 100);
}

/**
 * Divide un total en partes iguales (RN-09). Las partes suman exactamente el
 * total; los centavos sobrantes van a quien pagó (indicePagador).
 * $1,000 entre 3, pagó el primero → 333.34, 333.33, 333.33.
 */
export function dividirIguales(totalCentavos: number, partes: number, indicePagador = 0): number[] {
  return dividirPorPesos(totalCentavos, Array.from({ length: partes }, () => 1), indicePagador);
}

/**
 * Divide por porcentaje (RN-09). Los porcentajes admiten hasta 2 decimales y
 * deben sumar exactamente 100. Los centavos sobrantes van a quien pagó.
 */
export function dividirPorcentaje(totalCentavos: number, porcentajes: readonly number[], indicePagador = 0): number[] {
  const puntosBase = porcentajes.map((p) => {
    const pb = Math.round(p * 100);
    if (pb < 0 || Math.abs(pb - p * 100) > 1e-6) throw new RangeError(`Porcentaje no válido: ${p}`);
    return pb;
  });
  if (puntosBase.reduce((a, b) => a + b, 0) !== 10_000) throw new RangeError("Los porcentajes deben sumar 100 %");
  return dividirPorPesos(totalCentavos, puntosBase, indicePagador);
}

function dividirPorPesos(totalCentavos: number, pesos: readonly number[], indicePagador: number): number[] {
  validarCentavos(totalCentavos);
  if (totalCentavos < 0) throw new RangeError("El total no puede ser negativo");
  if (pesos.length === 0) throw new RangeError("Debe haber al menos una parte");
  if (indicePagador < 0 || indicePagador >= pesos.length) throw new RangeError("Índice de quien pagó fuera de rango");
  const sumaPesos = pesos.reduce((a, b) => a + b, 0);
  if (sumaPesos <= 0) throw new RangeError("Las partes deben sumar más de cero");
  const partes = pesos.map((p) => Math.floor((totalCentavos * p) / sumaPesos));
  const sobrante = totalCentavos - partes.reduce((a, b) => a + b, 0);
  partes[indicePagador] = (partes[indicePagador] ?? 0) + sobrante;
  return partes;
}
