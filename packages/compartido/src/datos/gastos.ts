/**
 * Acceso a datos de los gastos de la casa (SPEC 07), para móvil y web. Quién ve y cambia
 * cada gasto lo decide la base (RLS de `gasto`): un Menor solo lee los suyos. Cada función
 * lanza ErrorKasa con un mensaje claro en español.
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa } from "../db";
import { centavosDesdeTexto, MONEDAS_V1, type Moneda } from "../dinero";
import { divisionParaGuardar, validarDivision, type BorradorDivision, type Parte } from "../dominio/division";
import { rangoDelMes, validarGasto, type BorradorGasto, type Categoria, type Gasto } from "../dominio/gastos";
import { ErrorKasa } from "./familia";

/** Tope de filas por respuesta de la API (`max_rows`): un mes más largo se lee en varias páginas. */
export const FILAS_POR_PAGINA = 1000;

type ErrorPg = { message: string; code?: string };

function fallar(error: ErrorPg, porDefecto: string): never {
  if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
  if (error.code === "42501") throw new ErrorKasa("No tienes permiso para cambiar este gasto.", error.code);
  // Reglas propias de guardar_gasto, ya en español.
  if (error.code === "P0002" || error.code === "22023") throw new ErrorKasa(`${error.message}.`, error.code);
  // Las de integridad entre familias también; las restricciones de la tabla responden en inglés.
  if (error.code === "23514" && !/constraint/i.test(error.message)) throw new ErrorKasa(`${error.message}.`, error.code);
  throw new ErrorKasa(porDefecto, error.code);
}

type FilaGasto = {
  id: string; monto_centavos: number; moneda: string; categoria_id: string | null; pago_usuario_id: string | null;
  beneficiario_id: string | null; creado_por: string | null; fecha: string; nota: string | null; creado_en: string;
  cuenta_compartida_id?: string | null;
  division?: { count: number }[];
};
const COLUMNAS = "id, monto_centavos, moneda, categoria_id, pago_usuario_id, beneficiario_id, creado_por, fecha, nota, creado_en, cuenta_compartida_id";

const aMoneda = (m: string): Moneda => MONEDAS_V1.find((x) => x === m) ?? "MXN";
/** Columnas y conversión de un gasto, para leerlos desde otras secciones (SPEC 12). */
export const COLUMNAS_GASTO = COLUMNAS;
export const gastoDeFila = (g: unknown): Gasto => aGasto(g as FilaGasto);
const aGasto = (g: FilaGasto): Gasto => ({
  id: g.id, montoCentavos: Number(g.monto_centavos), moneda: aMoneda(g.moneda), categoriaId: g.categoria_id, pagoUsuarioId: g.pago_usuario_id,
  beneficiarioId: g.beneficiario_id, creadoPor: g.creado_por, fecha: g.fecha, nota: g.nota, creadoEn: new Date(g.creado_en),
  participantes: Number(g.division?.[0]?.count ?? 0),
  cuentaId: g.cuenta_compartida_id ?? null,
});

/** Las categorías de la familia, por nombre y con Otros al final. */
export async function listarCategorias(db: ClienteKasa, familiaId: string): Promise<Categoria[]> {
  const { data, error } = await db.from("categoria").select("id, nombre, icono").eq("familia_id", familiaId);
  if (error) fallar(error, "No pudimos cargar las categorías.");
  return (data ?? []).sort((a, b) => Number(a.nombre === "Otros") - Number(b.nombre === "Otros") || a.nombre.localeCompare(b.nombre, "es"));
}

/** Los gastos de un mes ("2026-12") que puedo ver, completos: el total es la suma de lo que se lee. */
export async function leerGastosDelMes(db: ClienteKasa, familiaId: string, mes: string): Promise<Gasto[]> {
  const { desde, hasta } = rangoDelMes(mes);
  const gastos: Gasto[] = [];
  for (;;) {
    // Con cuántos participan, para marcar "Dividido entre 3" (SPEC 08).
    const { data, error } = await db.from("gasto").select(`${COLUMNAS}, division(count)`).eq("familia_id", familiaId).gte("fecha", desde).lt("fecha", hasta)
      .order("fecha", { ascending: false }).order("creado_en", { ascending: false }).order("id", { ascending: true })
      .range(gastos.length, gastos.length + FILAS_POR_PAGINA - 1);
    if (error) fallar(error, "No pudimos cargar los gastos.");
    gastos.push(...data.map(aGasto));
    if (data.length < FILAS_POR_PAGINA) return gastos;
  }
}

/** Un gasto, o null si no existe o no lo puedo ver. */
export async function obtenerGasto(db: ClienteKasa, id: string): Promise<Gasto | null> {
  const { data, error } = await db.from("gasto").select(COLUMNAS).eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02") return null; // id mal escrito en la dirección
    fallar(error, "No pudimos cargar el gasto.");
  }
  return data ? aGasto(data) : null;
}

interface DatosGasto {
  id: string;
  familiaId: string;
  borrador: BorradorGasto;
  /** El día local del dispositivo. */
  hoy: string;
  /**
   * Cómo dividirlo (SPEC 08). Sin ella, un alta queda sin dividir y una edición conserva la
   * forma que tenía, con las partes recalculadas. Un Menor nunca la manda.
   */
  division?: BorradorDivision;
}

type FilaParte = { usuario_id: string; parte_centavos: number; porcentaje: number | null };
const aParte = (p: FilaParte): Parte => ({ usuarioId: p.usuario_id, parteCentavos: Number(p.parte_centavos), porcentaje: p.porcentaje });

/** Lo que devuelve guardar_gasto: el gasto con sus partes. */
export interface GastoGuardado {
  gasto: Gasto;
  partes: Parte[];
}

/** Un solo viaje a la base (RPC guardar_gasto), que se puede repetir sin duplicar. */
async function guardar(db: ClienteKasa, { id, familiaId, borrador, division }: DatosGasto, nuevo: boolean): Promise<GastoGuardado> {
  // Los tipos generados no dicen qué argumentos aceptan null.
  const { data, error } = await db.rpc("guardar_gasto", {
    p_id: id,
    p_nuevo: nuevo,
    p_familia: familiaId,
    p_monto: centavosDesdeTexto(borrador.monto)!,
    p_categoria: borrador.categoriaId as string,
    p_pago: (borrador.pagoUsuarioId || null) as string,
    p_beneficiario: borrador.beneficiarioId as string,
    p_fecha: borrador.fecha,
    p_nota: borrador.nota.trim(),
    ...(division ? { p_division: divisionParaGuardar(division) } : {}),
    // Sin la cuenta en el formulario, no se manda: una edición conserva la que tenía (SPEC 10).
    ...(borrador.cuentaId !== undefined ? { p_cuenta: { id: borrador.cuentaId } } : {}),
  });
  if (error) fallar(error, "No se pudo guardar el gasto. Vuelve a intentarlo.");
  return leerGastoGuardado(data);
}

/** Lo que devuelven guardar_gasto y registrar_compra: el gasto con sus partes. */
export function leerGastoGuardado(data: unknown): GastoGuardado {
  const fila = data as FilaGasto & { division?: FilaParte[] };
  const partes = Array.isArray(fila.division) ? fila.division.map(aParte) : [];
  return { gasto: { ...aGasto({ ...fila, division: undefined }), participantes: partes.length }, partes };
}

function revisar({ borrador, hoy, division }: DatosGasto): void {
  const problema = validarGasto(borrador, hoy) ?? (division ? validarDivision(division) : null);
  if (problema) throw new ErrorKasa(problema);
}

/** ¿Las partes guardadas son de la forma pedida? Sin forma pedida, cualquiera sirve. */
function coincideDivision(partes: readonly Parte[], d: BorradorDivision | undefined): boolean {
  if (!d) return true;
  if (d.forma === "ninguna") return partes.length === 0;
  if (partes.length !== d.usuarios.length) return false;
  return d.usuarios.every((u) => {
    const p = partes.find((x) => x.usuarioId === u);
    return p !== undefined && p.porcentaje === (d.forma === "porcentaje" ? Number(d.porcentajes[u]) : null);
  });
}

/** ¿El gasto guardado tiene lo que dice el formulario? Para saber si un reintento encontró otra versión. */
export const gastoCoincide = (g: Gasto, b: BorradorGasto): boolean =>
  g.montoCentavos === centavosDesdeTexto(b.monto) && g.categoriaId === b.categoriaId && (g.pagoUsuarioId ?? "") === b.pagoUsuarioId
  && g.beneficiarioId === b.beneficiarioId && g.fecha === b.fecha && (g.nota ?? "") === b.nota.trim()
  && (b.cuentaId === undefined || (g.cuentaId ?? null) === b.cuentaId);

/**
 * Registra un gasto. `id` sale de `nuevoId()` una vez por formulario: si no hubo respuesta
 * pero sí se guardó, volver a tocar Guardar no lo duplica. Si entre los dos intentos se
 * cambió algo, el gasto queda con lo último que se escribió.
 */
export async function crearGasto(db: ClienteKasa, datos: DatosGasto): Promise<GastoGuardado> {
  revisar(datos);
  const guardado = await guardar(db, datos, true);
  if (gastoCoincide(guardado.gasto, datos.borrador) && coincideDivision(guardado.partes, datos.division)) return guardado;
  try {
    return await guardar(db, datos, false);
  } catch (e) {
    // Un Menor no puede editar: que sepa que ya quedó registrado.
    if (e instanceof ErrorKasa && e.codigo === "42501") {
      throw new ErrorKasa("Este gasto ya se había guardado con lo que escribiste antes. Si algo está mal, pídele a un adulto que lo corrija.", e.codigo);
    }
    throw e;
  }
}

/** Guarda los cambios. Si alguien lo borró mientras tanto, avisa y no lo revive. */
export async function editarGasto(db: ClienteKasa, datos: DatosGasto): Promise<GastoGuardado> {
  revisar(datos);
  return guardar(db, datos, false);
}

export async function borrarGasto(db: ClienteKasa, id: string): Promise<void> {
  const { error, count } = await db.from("gasto").delete({ count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo borrar el gasto. Vuelve a intentarlo.");
  if (count === 0) throw new ErrorKasa("Este gasto ya no existe o no lo puedes borrar.");
}

export interface ResumenGastos {
  /** Del día 1 a hoy. */
  totalCentavos: number;
  /** El mes anterior completo. */
  anteriorCentavos: number;
}

/** Lo gastado en el mes y en el anterior (RF-29). `hoy` es el día local del dispositivo. */
export async function leerResumenGastos(db: ClienteKasa, familiaId: string, hoy: string): Promise<ResumenGastos> {
  const { data, error } = await db.rpc("resumen_gastos", { p_familia: familiaId, p_hoy: hoy });
  if (error) fallar(error, "No pudimos cargar los gastos del mes.");
  return { totalCentavos: Number(data?.[0]?.total_centavos ?? 0), anteriorCentavos: Number(data?.[0]?.anterior_centavos ?? 0) };
}

/** Las partes de un gasto, de la más grande a la más chica. Un Menor solo ve la suya. */
export async function leerDivision(db: ClienteKasa, gastoId: string): Promise<Parte[]> {
  const { data, error } = await db.from("division").select("usuario_id, parte_centavos, porcentaje").eq("gasto_id", gastoId)
    .order("parte_centavos", { ascending: false }).order("usuario_id", { ascending: true });
  if (error) {
    if (error.code === "22P02") return [];
    fallar(error, "No pudimos cargar cómo se dividió el gasto.");
  }
  return (data ?? []).map(aParte);
}

/** La última forma de dividir que usé, para proponerla en el siguiente gasto (RF-37). */
export async function leerDivisionPredeterminada(db: ClienteKasa, yo: string): Promise<unknown> {
  const { data, error } = await db.from("membresia").select("division_predeterminada").eq("usuario_id", yo).maybeSingle();
  if (error) fallar(error, "No pudimos cargar tu forma de dividir.");
  return data?.division_predeterminada ?? null;
}
