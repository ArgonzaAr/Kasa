/**
 * Dividir un gasto (RF-37, SPEC 08), igual en móvil y web. Las partes que se guardan las
 * calcula la base (`privado.calcular_division`); esto da lo mismo para la vista previa:
 * cada parte se redondea hacia abajo y los centavos que sobran van a quien pagó o, si no
 * participa, al participante de id menor (RN-09).
 */
import { dividirIguales, dividirPorcentaje, formatear, dinero } from "../dinero";
import type { Json } from "../db";
import { nombrePersona } from "./gastos";

export type FormaDivision = "ninguna" | "iguales" | "porcentaje";

/** Lo que hay en el formulario, como lo escribe la persona. */
export interface BorradorDivision {
  forma: FormaDivision;
  /** En el orden en que se muestran. */
  usuarios: string[];
  /** Por usuario, como texto. Solo cuenta en "porcentaje". */
  porcentajes: Record<string, string>;
}

export interface Parte {
  usuarioId: string;
  parteCentavos: number;
  /** null en partes iguales. */
  porcentaje: number | null;
}

export const SIN_DIVIDIR: BorradorDivision = { forma: "ninguna", usuarios: [], porcentajes: {} };

export const FORMAS_DIVISION: readonly { forma: FormaDivision; nombre: string }[] = [
  { forma: "ninguna", nombre: "No dividir" },
  { forma: "iguales", nombre: "Partes iguales" },
  { forma: "porcentaje", nombre: "Por porcentaje" },
];

type Personas = ReadonlyMap<string, { nombre: string }>;

const esEntero = (t: string | undefined) => /^\d{1,3}$/.test((t ?? "").trim());

/** La suma de los porcentajes, o null si alguno no es un entero. */
export function sumaPorcentajes(b: BorradorDivision): number | null {
  let suma = 0;
  for (const u of b.usuarios) {
    const t = b.porcentajes[u];
    if (!esEntero(t)) return null;
    suma += Number(t);
  }
  return suma;
}

/** "Suma 100 %", "Faltan 20 %" o "Sobran 10 %", en texto para no depender del color. */
export function textoSumaPorcentajes(b: BorradorDivision): string {
  const suma = sumaPorcentajes(b) ?? b.usuarios.reduce((t, u) => t + (esEntero(b.porcentajes[u]) ? Number(b.porcentajes[u]) : 0), 0);
  if (suma === 100) return "Suma 100 %";
  return suma < 100 ? `Faltan ${100 - suma} %` : `Sobran ${suma - 100} %`;
}

/** El problema de la división en español, o null si se puede guardar. */
export function validarDivision(b: BorradorDivision): string | null {
  if (b.forma === "ninguna") return null;
  if (b.usuarios.length < 2) return "Elige al menos a dos personas para dividir.";
  if (b.forma === "porcentaje") {
    const suma = sumaPorcentajes(b);
    if (suma === null || b.usuarios.some((u) => Number(b.porcentajes[u]) < 1 || Number(b.porcentajes[u]) > 100)) {
      return "Escribe el porcentaje de cada persona con un número entero de 1 a 100.";
    }
    if (suma !== 100) return `Los porcentajes deben sumar 100 %. ${textoSumaPorcentajes(b)}.`;
  }
  return null;
}

/** Quién se queda con los centavos que sobran: quien pagó o, si no participa, el de id menor. */
function indiceDelSobrante(usuarios: readonly string[], pagoId: string | null): number {
  const delPago = pagoId ? usuarios.indexOf(pagoId) : -1;
  if (delPago >= 0) return delPago;
  const menor = [...usuarios].sort()[0];
  return menor ? usuarios.indexOf(menor) : 0;
}

/** Las partes, en el orden del borrador, o null si la división todavía no es válida. */
export function calcularPartes(montoCentavos: number, pagoId: string | null, b: BorradorDivision): Parte[] | null {
  if (b.forma === "ninguna" || validarDivision(b) !== null || !Number.isSafeInteger(montoCentavos) || montoCentavos < 0) return null;
  const i = indiceDelSobrante(b.usuarios, pagoId);
  if (b.forma === "iguales") {
    const partes = dividirIguales(montoCentavos, b.usuarios.length, i);
    return b.usuarios.map((u, k) => ({ usuarioId: u, parteCentavos: partes[k] ?? 0, porcentaje: null }));
  }
  const porcentajes = b.usuarios.map((u) => Number(b.porcentajes[u]));
  const partes = dividirPorcentaje(montoCentavos, porcentajes, i);
  return b.usuarios.map((u, k) => ({ usuarioId: u, parteCentavos: partes[k] ?? 0, porcentaje: porcentajes[k] ?? null }));
}

/** Lo que recibe `guardar_gasto` en `p_division`. */
export function divisionParaGuardar(b: BorradorDivision): Json {
  if (b.forma === "iguales") return { forma: "iguales", usuarios: b.usuarios };
  if (b.forma === "porcentaje") {
    return { forma: "porcentaje", partes: b.usuarios.map((u) => ({ usuario: u, porcentaje: Number(b.porcentajes[u]) })) };
  }
  return { forma: "ninguna" };
}

/** Lo que ya tiene guardado un gasto, para editarlo. */
export function borradorDeDivision(partes: readonly Parte[]): BorradorDivision {
  if (partes.length === 0) return SIN_DIVIDIR;
  const porPorcentaje = partes.every((p) => p.porcentaje !== null);
  return {
    forma: porPorcentaje ? "porcentaje" : "iguales",
    usuarios: partes.map((p) => p.usuarioId),
    porcentajes: porPorcentaje ? Object.fromEntries(partes.map((p) => [p.usuarioId, String(p.porcentaje)])) : {},
  };
}

/**
 * La forma que se propone en un gasto nuevo: la última que usó quien registra (RF-37), con
 * los participantes que siguen siendo adultos de la familia. Si por porcentaje se fue
 * alguien, ya no suman 100 y se propone partes iguales entre los que quedan. Con menos de
 * dos, no se divide.
 */
export function divisionPropuesta(predeterminada: unknown, adultos: readonly string[]): BorradorDivision {
  if (typeof predeterminada !== "object" || predeterminada === null) return SIN_DIVIDIR;
  const { forma, partes } = predeterminada as { forma?: unknown; partes?: unknown };
  if ((forma !== "iguales" && forma !== "porcentaje") || !Array.isArray(partes)) return SIN_DIVIDIR;
  const leidas = partes.flatMap((p: unknown) => {
    const { usuario, porcentaje } = (p ?? {}) as { usuario?: unknown; porcentaje?: unknown };
    return typeof usuario === "string" ? [{ usuario, porcentaje: typeof porcentaje === "number" ? porcentaje : null }] : [];
  });
  const vigentes = leidas.filter((p) => adultos.includes(p.usuario));
  if (vigentes.length < 2) return SIN_DIVIDIR;
  const usuarios = vigentes.map((p) => p.usuario);
  if (forma === "porcentaje" && vigentes.length === leidas.length && vigentes.every((p) => p.porcentaje !== null)) {
    return { forma, usuarios, porcentajes: Object.fromEntries(vigentes.map((p) => [p.usuario, String(p.porcentaje)])) };
  }
  return { forma: "iguales", usuarios, porcentajes: {} };
}

/** Al cambiar de forma o de participantes, quien entra a Por porcentaje empieza vacío. */
export function cambiarParticipante(b: BorradorDivision, usuarioId: string, incluir: boolean, orden: readonly string[]): BorradorDivision {
  const elegidos = new Set(b.usuarios);
  if (incluir) elegidos.add(usuarioId);
  else elegidos.delete(usuarioId);
  const usuarios = orden.filter((u) => elegidos.has(u));
  const porcentajes = Object.fromEntries(Object.entries(b.porcentajes).filter(([u]) => elegidos.has(u)));
  return { ...b, usuarios, porcentajes };
}

/** "Ana, Luis y Beto". */
export function listaNombres(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? "";
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

const nombreEnLista = (id: string, yo: string, personas: Personas) => (id === yo ? "tú" : nombrePersona(id, yo, personas));

/**
 * "Se divide entre tú y Luis, partes iguales" o "Se divide entre tú (50 %), Luis (30 %) y
 * Beto (20 %)". Se muestra sin abrir "Más opciones", para que nada se divida sin que se vea.
 */
export function resumenDivision(b: BorradorDivision, yo: string, personas: Personas): string | null {
  if (b.forma === "ninguna" || b.usuarios.length === 0) return null;
  if (b.forma === "iguales") return `Se divide entre ${listaNombres(b.usuarios.map((u) => nombreEnLista(u, yo, personas)))}, partes iguales`;
  return `Se divide entre ${listaNombres(b.usuarios.map((u) => `${nombreEnLista(u, yo, personas)} (${b.porcentajes[u]?.trim() || "?"} %)`))}`;
}

/** "Dividido entre 3", en la fila del gasto. */
export const textoDividido = (participantes: number): string => `Dividido entre ${participantes}`;

/** Una fila por participante en el detalle del gasto, con lo que le debe a quien pagó. */
export function detallePartes(o: { partes: readonly Parte[]; pagoId: string | null; yo: string; personas: Personas }): {
  usuarioId: string;
  nombre: string;
  monto: string;
  nota: string;
}[] {
  const quienPago = o.pagoId ? nombrePersona(o.pagoId, o.yo, o.personas) : "quien pagó";
  return o.partes.map((p) => {
    const monto = formatear(dinero(p.parteCentavos));
    const nombre = nombrePersona(p.usuarioId, o.yo, o.personas);
    const pct = p.porcentaje === null ? "" : ` (${p.porcentaje} %)`;
    let nota: string;
    if (p.usuarioId === o.pagoId) nota = p.usuarioId === o.yo ? `Tu parte${pct}. Pagaste tú` : `Su parte${pct}. Pagó`;
    else if (p.usuarioId === o.yo) nota = `Tu parte${pct}. Le debes a ${quienPago}`;
    else if (o.pagoId === o.yo) nota = `Su parte${pct}. Te debe`;
    else nota = `Su parte${pct}. Le debe a ${quienPago}`;
    return { usuarioId: p.usuarioId, nombre, monto, nota };
  });
}

/**
 * Confirmación al borrar un gasto con división (RN-16). `extra` agrega lo que pasa con lo
 * demás, por ejemplo los artículos de una lista que vuelven a contar (SPEC 09).
 */
export function confirmacionBorrarGasto(partes: readonly Parte[], yo: string, personas: Personas, extra?: string | null): string {
  const frases = ["¿Borrar este gasto?"];
  if (partes.length > 0) {
    frases.push(`Está dividido entre ${listaNombres(partes.map((p) => nombreEnLista(p.usuarioId, yo, personas)))}. Al borrarlo se recalculan los saldos.`);
  }
  if (extra) frases.push(extra);
  frases.push("No se puede deshacer.");
  return frases.join(" ");
}
