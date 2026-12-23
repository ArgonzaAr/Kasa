/**
 * Gastos de la casa (RF-26 a RF-29, SPEC 07), igual en móvil y web. Los montos son centavos
 * enteros y la fecha es un día ("2026-12-18"), no un momento: no cambia con la zona horaria.
 */
import { centavosDesdeTexto, type Moneda } from "../dinero";
import { ICONOS, type NombreIcono } from "../navegacion/iconos";
import { claveDia, leerFecha, textoDia, textoMes } from "./calendario";
import { esAdulto, type Rol } from "./roles";

export interface Gasto {
  id: string;
  montoCentavos: number;
  moneda: Moneda;
  categoriaId: string | null;
  pagoUsuarioId: string | null;
  /** null = toda la casa. */
  beneficiarioId: string | null;
  creadoPor: string | null;
  /** "AAAA-MM-DD", sin hora. */
  fecha: string;
  nota: string | null;
  creadoEn: Date;
  /** Cuántos participan si está dividido (SPEC 08); 0 o ausente si no. */
  participantes?: number;
  /** La cuenta compartida de la que se pagó (SPEC 10). */
  cuentaId?: string | null;
}

export interface Categoria {
  id: string;
  nombre: string;
  icono: string | null;
}

/** Lo que hay en el formulario, como lo escribe la persona. */
export interface BorradorGasto {
  monto: string;
  categoriaId: string | null;
  pagoUsuarioId: string;
  beneficiarioId: string | null;
  fecha: string;
  nota: string;
  /**
   * Desde qué cuenta se pagó (SPEC 10). `undefined`: el formulario no la ofrece (un Menor, una
   * compra de lista) y no se manda; null: ninguna.
   */
  cuentaId?: string | null;
}

/** null = sin ese filtro. */
export interface FiltroGastos {
  categoriaId: string | null;
  pagoUsuarioId: string | null;
}

export const SIN_FILTROS: FiltroGastos = { categoriaId: null, pagoUsuarioId: null };
/** Para filtrar los gastos que no tienen categoría. */
export const SIN_CATEGORIA = "sin-categoria";
export const NOMBRE_SIN_CATEGORIA = "Sin categoría";
export const TODA_LA_CASA = "Toda la casa";
export const LARGO_NOTA_GASTO = 200;
/** $9,999,999.99, el mismo tope que pone la base. */
export const MONTO_MAXIMO_CENTAVOS = 999_999_999;

/** Edita o borra cualquier adulto de la familia; un Menor, ni los suyos (matriz de permisos). */
export const puedeEditarGasto = (rol: Rol | null | undefined): boolean => esAdulto(rol);

// Formulario ------------------------------------------------------------------------------

/** Valores por defecto (RF-26): categoría Otros, pagué yo, hoy y para toda la casa. El de un Menor siempre es para él. */
export function borradorNuevo(o: { yo: string; rol: Rol; categorias: readonly Categoria[]; hoy: string }): BorradorGasto {
  return {
    monto: "",
    categoriaId: o.categorias.find((c) => c.nombre === "Otros")?.id ?? null,
    pagoUsuarioId: o.yo,
    beneficiarioId: esAdulto(o.rol) ? null : o.yo,
    fecha: o.hoy,
    nota: "",
    ...(esAdulto(o.rol) ? { cuentaId: null } : {}),
  };
}

/** 85050 → "850.50", para editar el monto como texto. */
export const textoMonto = (centavos: number): string => `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, "0")}`;

export const borradorDeGasto = (g: Gasto): BorradorGasto => ({
  monto: textoMonto(g.montoCentavos),
  categoriaId: g.categoriaId,
  pagoUsuarioId: g.pagoUsuarioId ?? "",
  beneficiarioId: g.beneficiarioId,
  fecha: g.fecha,
  nota: g.nota ?? "",
  cuentaId: g.cuentaId ?? null,
});

/** El problema del formulario en español, o null si se puede guardar. `hoy` es el día local del dispositivo. */
export function validarGasto(b: BorradorGasto, hoy: string): string | null {
  if (!b.monto.trim()) return "Escribe cuánto se gastó.";
  const centavos = centavosDesdeTexto(b.monto);
  if (centavos === null) return "Escribe el monto con números, por ejemplo 850 o 85.50.";
  if (centavos === 0) return "El monto debe ser mayor a cero.";
  if (centavos > MONTO_MAXIMO_CENTAVOS) return "El monto más grande que se puede registrar es $9,999,999.99.";
  if (Number.isNaN(diaDeGasto(b.fecha).getTime())) return "Elige la fecha del gasto.";
  if (b.fecha > hoy) return "La fecha no puede ser futura.";
  if (b.nota.trim().length > LARGO_NOTA_GASTO) return `La nota puede tener hasta ${LARGO_NOTA_GASTO} caracteres.`;
  return null;
}

// Meses -----------------------------------------------------------------------------------

/** "2026-12-18" como fecha del dispositivo, para mostrarla. Inválida si no es un día del calendario. */
export function diaDeGasto(fecha: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return new Date(NaN);
  const d = leerFecha(fecha, "12:00");
  return claveDia(d) === fecha ? d : new Date(NaN);
}

/** "2026-12-18" → "2026-12". */
export const mesDe = (fecha: string): string => fecha.slice(0, 7);

const primerDia = (mes: string, n = 0) => new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1);

/** El mes que está a `n` meses: ("2026-12", 1) → "2027-01". */
export const sumarMeses = (mes: string, n: number): string => mesDe(claveDia(primerDia(mes, n)));

/** Del día 1 (incluido) al día 1 del mes siguiente (sin incluir). */
export const rangoDelMes = (mes: string): { desde: string; hasta: string } => ({ desde: `${mes}-01`, hasta: `${sumarMeses(mes, 1)}-01` });

const mayuscula = (t: string) => t.charAt(0).toLocaleUpperCase("es") + t.slice(1);

/** "diciembre de 2026". */
export const textoMesGastos = (mes: string): string => textoMes(primerDia(mes));
/** "Diciembre", para Inicio. */
export const nombreMes = (mes: string): string => mayuscula(primerDia(mes).toLocaleDateString("es-MX", { month: "long" }));
/** "Viernes, 18 de diciembre", con el año si no es el actual. */
export const textoFechaGasto = (fecha: string, hoy: Date): string => mayuscula(textoDia(diaDeGasto(fecha), hoy));

// Ver, filtrar y sumar ----------------------------------------------------------------------

export const hayFiltros = (f: FiltroGastos): boolean => f.categoriaId !== null || f.pagoUsuarioId !== null;

export const filtrarGastos = (gastos: readonly Gasto[], f: FiltroGastos): Gasto[] =>
  gastos.filter((g) => (f.categoriaId === null || (g.categoriaId ?? SIN_CATEGORIA) === f.categoriaId)
    && (f.pagoUsuarioId === null || g.pagoUsuarioId === f.pagoUsuarioId));

export const sumarGastos = (gastos: readonly Gasto[]): number => gastos.reduce((total, g) => total + g.montoCentavos, 0);

/** Del día más reciente al más antiguo; en cada día, primero lo último que se registró. */
export function gastosPorDia(gastos: readonly Gasto[]): { fecha: string; gastos: Gasto[] }[] {
  const dias = new Map<string, Gasto[]>();
  const ordenados = [...gastos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.getTime() - a.creadoEn.getTime() || a.id.localeCompare(b.id));
  for (const g of ordenados) dias.set(g.fecha, [...(dias.get(g.fecha) ?? []), g]);
  return [...dias].map(([fecha, suyos]) => ({ fecha, gastos: suyos }));
}

export interface TotalCategoria {
  id: string;
  nombre: string;
  icono: NombreIcono;
  centavos: number;
}

/** Cuánto se fue en cada categoría, de mayor a menor. Suman lo mismo que los gastos. */
export function totalesPorCategoria(gastos: readonly Gasto[], categorias: readonly Categoria[]): TotalCategoria[] {
  const totales = new Map<string, TotalCategoria>();
  for (const g of gastos) {
    const c = categorias.find((x) => x.id === g.categoriaId);
    const id = c?.id ?? SIN_CATEGORIA;
    const previo = totales.get(id) ?? { id, nombre: c?.nombre ?? NOMBRE_SIN_CATEGORIA, icono: iconoCategoria(c?.icono), centavos: 0 };
    totales.set(id, { ...previo, centavos: previo.centavos + g.montoCentavos });
  }
  return [...totales.values()].sort((a, b) => b.centavos - a.centavos || a.nombre.localeCompare(b.nombre, "es"));
}

/** Opciones de los filtros: las categorías de la familia y quienes pagaron algo. El filtro activo siempre aparece. */
export function opcionesFiltro(o: {
  gastos: readonly Gasto[];
  categorias: readonly Categoria[];
  filtro: FiltroGastos;
  nombrar: (usuarioId: string) => string;
}): { categorias: { id: string; nombre: string }[]; pagaron: { id: string; nombre: string }[] } {
  const sinCategoria = o.filtro.categoriaId === SIN_CATEGORIA || o.gastos.some((g) => g.categoriaId === null);
  const ids = new Set(o.gastos.flatMap((g) => (g.pagoUsuarioId ? [g.pagoUsuarioId] : [])));
  if (o.filtro.pagoUsuarioId) ids.add(o.filtro.pagoUsuarioId);
  return {
    categorias: [...o.categorias.map(({ id, nombre }) => ({ id, nombre })), ...(sinCategoria ? [{ id: SIN_CATEGORIA, nombre: NOMBRE_SIN_CATEGORIA }] : [])],
    pagaron: [...ids].map((id) => ({ id, nombre: o.nombrar(id) })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
  };
}

const ICONOS_CATEGORIA: readonly NombreIcono[] = ["comida", "casa", "transporte", "escuela", "salud", "otros"];

/** El ícono que guarda la base; uno desconocido usa el de Otros. */
export const iconoCategoria = (icono: string | null | undefined): NombreIcono =>
  ICONOS_CATEGORIA.find((x) => x === icono && x in ICONOS) ?? "otros";

export const nombreCategoria = (id: string | null, categorias: readonly Categoria[]): string =>
  categorias.find((c) => c.id === id)?.nombre ?? NOMBRE_SIN_CATEGORIA;

/** "Tú", su nombre (también de quien ya salió de la familia) o "Sin registrar". */
export function nombrePersona(id: string | null, yo: string, personas: ReadonlyMap<string, { nombre: string }>): string {
  if (!id) return "Sin registrar";
  return id === yo ? "Tú" : personas.get(id)?.nombre || "Alguien de la familia";
}

/** "Pagó Ana. Para Sofía. Súper de la semana". Para quién solo se dice si no es toda la casa. */
export function detalleGasto(g: Gasto, yo: string, personas: ReadonlyMap<string, { nombre: string }>): string {
  const pago = g.pagoUsuarioId === yo ? "Pagaste tú" : `Pagó ${nombrePersona(g.pagoUsuarioId, yo, personas)}`;
  return [
    g.pagoUsuarioId ? pago : null,
    g.beneficiarioId ? (g.beneficiarioId === yo ? "Para ti" : `Para ${nombrePersona(g.beneficiarioId, yo, personas)}`) : null,
    g.nota,
  ].filter(Boolean).join(". ");
}

/** Un tramo de la barra del mes (SPEC 20): una categoría, o "Otras" con lo que no cupo. */
export interface TramoCategoria extends TotalCategoria {
  /** Qué parte del total es, de 0 a 100. */
  porcentaje: number;
}

/**
 * La barra del mes por categoría (SPEC 20): las de más gasto y, si hay más de `maximo`, las
 * demás juntas en "Otras". Los porcentajes suman 100 (salvo redondeo); sin gastos, vacía.
 */
export function barraDeCategorias(totales: readonly TotalCategoria[], maximo = 5): TramoCategoria[] {
  const total = totales.reduce((t, c) => t + c.centavos, 0);
  if (total <= 0) return [];
  const visibles = totales.length > maximo ? totales.slice(0, maximo - 1) : [...totales];
  const resto = totales.slice(visibles.length);
  const tramos: TotalCategoria[] = resto.length
    ? [...visibles, { id: "otras", nombre: "Otras", icono: "mas", centavos: resto.reduce((t, c) => t + c.centavos, 0) }]
    : visibles;
  return tramos.map((c) => ({ ...c, porcentaje: (c.centavos / total) * 100 }));
}
