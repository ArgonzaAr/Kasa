/**
 * Acceso a datos de quién debe a quién y de los pagos entre la familia (SPEC 08), para
 * móvil y web. Los saldos los calcula la base (`saldos_familia`); quién ve y registra pagos
 * lo deciden las políticas RLS de `liquidacion`: solo los adultos.
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa } from "../db";
import { centavosDesdeTexto, MONEDAS_V1, type Moneda } from "../dinero";
import { validarLiquidacion, type BorradorLiquidacion, type Liquidacion, type Saldo } from "../dominio/saldos";
import { ErrorKasa } from "./familia";
import { FILAS_POR_PAGINA } from "./gastos";

type ErrorPg = { message: string; code?: string };

function fallar(error: ErrorPg, porDefecto: string): never {
  if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
  if (error.code === "42501") throw new ErrorKasa("No tienes permiso para registrar pagos en esta familia.", error.code);
  // Reglas propias de guardar_liquidacion y de la integridad entre familias, ya en español.
  if (error.code === "22023") throw new ErrorKasa(`${error.message}.`, error.code);
  if (error.code === "23514" && !/constraint/i.test(error.message)) throw new ErrorKasa(`${error.message}.`, error.code);
  throw new ErrorKasa(porDefecto, error.code);
}

type FilaLiquidacion = {
  id: string; paga_id: string; recibe_id: string; monto_centavos: number; moneda: string; fecha: string; creado_por: string | null; creado_en: string;
};
const COLUMNAS = "id, paga_id, recibe_id, monto_centavos, moneda, fecha, creado_por, creado_en";

const aMoneda = (m: string): Moneda => MONEDAS_V1.find((x) => x === m) ?? "MXN";
const aLiquidacion = (l: FilaLiquidacion): Liquidacion => ({
  id: l.id, pagaId: l.paga_id, recibeId: l.recibe_id, montoCentavos: Number(l.monto_centavos), moneda: aMoneda(l.moneda),
  fecha: l.fecha, creadoPor: l.creado_por, creadoEn: new Date(l.creado_en),
});

/** Quién debe a quién, neto por par (RF-38). A un Menor la base no le devuelve nada. */
export async function leerSaldos(db: ClienteKasa, familiaId: string): Promise<Saldo[]> {
  const { data, error } = await db.rpc("saldos_familia", { p_familia: familiaId });
  if (error) fallar(error, "No pudimos cargar quién debe a quién.");
  return (data ?? []).map((s) => ({ debeId: s.debe_id, acreedorId: s.acreedor_id, montoCentavos: Number(s.monto_centavos) }));
}

/** Todos los pagos entre la familia, del más reciente al más antiguo. */
export async function listarLiquidaciones(db: ClienteKasa, familiaId: string): Promise<Liquidacion[]> {
  const pagos: Liquidacion[] = [];
  for (;;) {
    const { data, error } = await db.from("liquidacion").select(COLUMNAS).eq("familia_id", familiaId)
      .order("fecha", { ascending: false }).order("creado_en", { ascending: false }).order("id", { ascending: true })
      .range(pagos.length, pagos.length + FILAS_POR_PAGINA - 1);
    if (error) fallar(error, "No pudimos cargar los pagos.");
    pagos.push(...data.map(aLiquidacion));
    if (data.length < FILAS_POR_PAGINA) return pagos;
  }
}

/**
 * ¿Hay algo que mostrar en la tarjeta Quién debe a quién? Sí, si la familia ya dividió
 * algún gasto o registró algún pago. No hay apartados vacíos.
 */
export async function hayDivisionesOPagos(db: ClienteKasa, familiaId: string): Promise<boolean> {
  const [divisiones, pagos] = await Promise.all([
    db.from("division").select("gasto_id, gasto!inner(familia_id)", { count: "exact", head: true }).eq("gasto.familia_id", familiaId),
    db.from("liquidacion").select("id", { count: "exact", head: true }).eq("familia_id", familiaId),
  ]);
  if (divisiones.error) fallar(divisiones.error, "No pudimos cargar quién debe a quién.");
  if (pagos.error) fallar(pagos.error, "No pudimos cargar quién debe a quién.");
  return (divisiones.count ?? 0) > 0 || (pagos.count ?? 0) > 0;
}

interface DatosLiquidacion {
  /** De `nuevoId()`, una vez por formulario: reintentar no duplica el pago ni el aviso. */
  id: string;
  familiaId: string;
  borrador: BorradorLiquidacion;
  /** El día local del dispositivo. */
  hoy: string;
}

/** Registra un pago entre dos personas (RF-39), en un solo viaje que se puede repetir. */
export async function crearLiquidacion(db: ClienteKasa, { id, familiaId, borrador, hoy }: DatosLiquidacion): Promise<Liquidacion> {
  const problema = validarLiquidacion(borrador, hoy);
  if (problema) throw new ErrorKasa(problema);
  const { data, error } = await db.rpc("guardar_liquidacion", {
    p_id: id,
    p_familia: familiaId,
    p_paga: borrador.pagaId,
    p_recibe: borrador.recibeId,
    p_monto: centavosDesdeTexto(borrador.monto)!,
    p_fecha: borrador.fecha,
  });
  if (error) fallar(error, "No se pudo registrar el pago. Vuelve a intentarlo.");
  return aLiquidacion(data as unknown as FilaLiquidacion);
}

/** Borra un pago; el saldo se recalcula solo (RN-16). */
export async function borrarLiquidacion(db: ClienteKasa, id: string): Promise<void> {
  const { error, count } = await db.from("liquidacion").delete({ count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo borrar el pago. Vuelve a intentarlo.");
  if (count === 0) throw new ErrorKasa("Este pago ya no existe o no lo puedes borrar.");
}
