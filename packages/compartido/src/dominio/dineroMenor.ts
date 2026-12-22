/**
 * Dinero del Menor (RF-40, RF-41, SPEC 12), igual en móvil y web. El saldo lo calcula la base
 * (`dinero_menor`): lo que se le dio menos los gastos que pagó él. Lo que un adulto le compra
 * se ve en su historial, pero no baja su saldo.
 */
import { centavosDesdeTexto, dinero, formatear } from "../dinero";
import { MONTO_MAXIMO_CENTAVOS, diaDeGasto, nombreCategoria, type Categoria, type Gasto } from "./gastos";

export interface Asignacion {
  id: string;
  menorId: string;
  montoCentavos: number;
  concepto: string;
  /** "AAAA-MM-DD". */
  fecha: string;
  creadoPor: string | null;
  creadoEn: Date;
}

export interface DineroMenor {
  asignadoCentavos: number;
  gastadoCentavos: number;
  saldoCentavos: number;
}

export interface BorradorDinero {
  monto: string;
  concepto: string;
  fecha: string;
}

export const CONCEPTOS_DINERO = ["Domingo", "Gasto diario", "Premio"] as const;
export const LARGO_CONCEPTO = 40;

export const dineroNuevo = (hoy: string): BorradorDinero => ({ monto: "", concepto: "Domingo", fecha: hoy });

export function validarDinero(b: BorradorDinero, hoy: string): string | null {
  if (!b.monto.trim()) return "Escribe cuánto le das.";
  const c = centavosDesdeTexto(b.monto);
  if (c === null) return "Escribe el monto con números, por ejemplo 200 o 50.50.";
  if (c === 0) return "El monto debe ser mayor a cero.";
  if (c > MONTO_MAXIMO_CENTAVOS) return "El monto más grande que se puede registrar es $9,999,999.99.";
  const concepto = b.concepto.trim();
  if (!concepto) return "Escribe para qué es, por ejemplo Domingo.";
  if (concepto.length > LARGO_CONCEPTO) return `El concepto puede tener hasta ${LARGO_CONCEPTO} caracteres.`;
  if (Number.isNaN(diaDeGasto(b.fecha).getTime())) return "Elige la fecha.";
  if (b.fecha > hoy) return "La fecha no puede ser futura.";
  return null;
}

const pesos = (c: number) => formatear(dinero(c));

/**
 * "Te quedan $150.00" o "Te pasaste por $20.00" para el Menor; "Le quedan…" o "Se pasó por…"
 * para un adulto. Pasarse se dice con palabras, no solo con color.
 */
export function textoSaldoMenor(saldoCentavos: number, paraElMenor: boolean): string {
  if (saldoCentavos < 0) return `${paraElMenor ? "Te pasaste" : "Se pasó"} por ${pesos(-saldoCentavos)}`;
  return `${paraElMenor ? "Te quedan" : "Le quedan"} ${pesos(saldoCentavos)}`;
}

export type MovimientoMenor =
  | { tipo: "recibio"; id: string; fecha: string; creadoEn: Date; texto: string; monto: string; asignacion: Asignacion }
  | { tipo: "gasto" | "compraron"; id: string; fecha: string; creadoEn: Date; texto: string; monto: string; gasto: Gasto };

/**
 * El historial del Menor, del más reciente al más antiguo: lo que recibió ("Domingo +$200.00"),
 * lo que gastó él ("Papelería −$50.00") y lo que le compraron, que no baja su saldo.
 */
export function historialMenor(o: {
  menorId: string; asignaciones: readonly Asignacion[]; gastos: readonly Gasto[]; categorias: readonly Categoria[]; paraElMenor: boolean;
}): MovimientoMenor[] {
  const items: MovimientoMenor[] = [
    ...o.asignaciones.map((a) => ({ tipo: "recibio" as const, id: a.id, fecha: a.fecha, creadoEn: a.creadoEn, texto: a.concepto, monto: `+${pesos(a.montoCentavos)}`, asignacion: a })),
    ...o.gastos.flatMap((g): MovimientoMenor[] => {
      const que = g.nota || nombreCategoria(g.categoriaId, o.categorias);
      if (g.pagoUsuarioId === o.menorId) return [{ tipo: "gasto" as const, id: g.id, fecha: g.fecha, creadoEn: g.creadoEn, texto: que, monto: `−${pesos(g.montoCentavos)}`, gasto: g }];
      if (g.beneficiarioId === o.menorId) {
        return [{ tipo: "compraron" as const, id: g.id, fecha: g.fecha, creadoEn: g.creadoEn, texto: `${o.paraElMenor ? "Te compraron" : "Le compraron"}: ${que}`,
          monto: `${pesos(g.montoCentavos)}, no baja ${o.paraElMenor ? "tu" : "su"} dinero`, gasto: g }];
      }
      return [];
    }),
  ];
  return items.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.getTime() - a.creadoEn.getTime() || a.id.localeCompare(b.id));
}

/** Lo que dice un movimiento al lector de pantalla y en la fila. */
export const textoMovimientoMenor = (m: MovimientoMenor): string => (m.tipo === "recibio" ? `Recibió ${m.monto}: ${m.texto}` : `${m.texto}. ${m.monto}`);

export const confirmacionBorrarAsignacion = (a: Pick<Asignacion, "concepto" | "montoCentavos">, nombre: string): string =>
  `¿Borrar ${a.concepto} de ${pesos(a.montoCentavos)} para ${nombre}? Su saldo baja esa cantidad. No se puede deshacer.`;
