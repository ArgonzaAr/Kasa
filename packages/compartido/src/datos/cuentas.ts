/**
 * Acceso a datos de las cuentas compartidas (SPEC 10), para móvil y web. Quién ve y escribe lo
 * decide la base (RLS de solo adultos); el retiro de un gasto lo mantiene ella (RN-13).
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa } from "../db";
import { centavosDesdeTexto, MONEDAS_V1, type Moneda } from "../dinero";
import {
  validarCuenta, validarMovimientoCuenta, type BorradorCuenta, type BorradorMovimientoCuenta, type CuentaCompartida, type MovimientoCuenta,
  type TipoMovimientoCuenta,
} from "../dominio/cuentas";
import { ErrorKasa } from "./familia";
import { FILAS_POR_PAGINA } from "./gastos";

type ErrorPg = { message: string; code?: string };

function fallar(error: ErrorPg, porDefecto: string): never {
  if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
  if (error.code === "42501") {
    // El retiro de un gasto solo cambia desde el gasto; el mensaje ya viene en español.
    if (/gasto/.test(error.message)) throw new ErrorKasa(`${error.message}.`, error.code);
    throw new ErrorKasa("No tienes permiso para cambiar las cuentas de la familia.", error.code);
  }
  if (error.code === "22023") throw new ErrorKasa(`${error.message}.`, error.code);
  if (error.code === "23514" && !/constraint/i.test(error.message)) throw new ErrorKasa(`${error.message}.`, error.code);
  throw new ErrorKasa(porDefecto, error.code);
}

const aMoneda = (m: string): Moneda => MONEDAS_V1.find((x) => x === m) ?? "MXN";

type FilaCuenta = { id: string; nombre: string; banco: string | null; ultimos4: string | null; saldo_inicial_centavos: number; meta_centavos: number | null; moneda: string };
const aCuenta = (c: FilaCuenta): CuentaCompartida => ({
  id: c.id, nombre: c.nombre, banco: c.banco, ultimos4: c.ultimos4, saldoInicialCentavos: Number(c.saldo_inicial_centavos),
  metaCentavos: c.meta_centavos === null ? null : Number(c.meta_centavos), moneda: aMoneda(c.moneda),
});
const COLUMNAS_CUENTA = "id, nombre, banco, ultimos4, saldo_inicial_centavos, meta_centavos, moneda";

type FilaMovimiento = {
  id: string; cuenta_id: string; tipo: TipoMovimientoCuenta; monto_centavos: number; fecha: string; nota: string | null;
  gasto_id: string | null; transferencia_id: string | null; creado_en: string;
};
const aMovimiento = (m: FilaMovimiento): MovimientoCuenta => ({
  id: m.id, cuentaId: m.cuenta_id, tipo: m.tipo, montoCentavos: Number(m.monto_centavos), fecha: m.fecha, nota: m.nota,
  gastoId: m.gasto_id, transferenciaId: m.transferencia_id, creadoEn: new Date(m.creado_en),
});
const COLUMNAS_MOVIMIENTO = "id, cuenta_id, tipo, monto_centavos, fecha, nota, gasto_id, transferencia_id, creado_en";

/** Las cuentas de la familia, por nombre. */
export async function listarCuentas(db: ClienteKasa, familiaId: string): Promise<CuentaCompartida[]> {
  const { data, error } = await db.from("cuenta_compartida").select(COLUMNAS_CUENTA).eq("familia_id", familiaId);
  if (error) fallar(error, "No pudimos cargar las cuentas.");
  return (data ?? []).map(aCuenta).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Una cuenta, o null si no existe o no la puedo ver. */
export async function obtenerCuenta(db: ClienteKasa, id: string): Promise<CuentaCompartida | null> {
  const { data, error } = await db.from("cuenta_compartida").select(COLUMNAS_CUENTA).eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02") return null;
    fallar(error, "No pudimos cargar la cuenta.");
  }
  return data ? aCuenta(data) : null;
}

/** El saldo de cada cuenta (RN-13), calculado por la base. */
export async function leerSaldosCuentas(db: ClienteKasa, familiaId: string): Promise<Map<string, number>> {
  const { data, error } = await db.rpc("saldos_cuentas", { p_familia: familiaId });
  if (error) fallar(error, "No pudimos cargar los saldos.");
  return new Map((data ?? []).map((s) => [s.cuenta_id, Number(s.saldo_centavos)]));
}

function filaDeCuenta(b: BorradorCuenta) {
  const problema = validarCuenta(b);
  if (problema) throw new ErrorKasa(problema);
  return {
    nombre: b.nombre.trim(), banco: b.banco.trim() || null, ultimos4: b.ultimos4.trim() || null,
    saldo_inicial_centavos: b.saldoInicial.trim() ? centavosDesdeTexto(b.saldoInicial)! : 0,
    meta_centavos: b.meta.trim() ? centavosDesdeTexto(b.meta)! : null,
  };
}

/** Registra una cuenta (RF-34). Con el id del formulario, un reintento no la duplica. */
export async function crearCuenta(db: ClienteKasa, o: { id: string; familiaId: string; borrador: BorradorCuenta }): Promise<CuentaCompartida> {
  const fila = { id: o.id, familia_id: o.familiaId, ...filaDeCuenta(o.borrador) };
  const { data, error } = await db.from("cuenta_compartida").upsert(fila, { onConflict: "id" }).select(COLUMNAS_CUENTA).single();
  if (error) fallar(error, "No se pudo guardar la cuenta. Vuelve a intentarlo.");
  return aCuenta(data);
}

export async function editarCuenta(db: ClienteKasa, id: string, borrador: BorradorCuenta): Promise<CuentaCompartida> {
  const { data, error } = await db.from("cuenta_compartida").update(filaDeCuenta(borrador)).eq("id", id).select(COLUMNAS_CUENTA).maybeSingle();
  if (error) fallar(error, "No se pudo guardar la cuenta. Vuelve a intentarlo.");
  if (!data) throw new ErrorKasa("Esta cuenta ya no existe.");
  return aCuenta(data);
}

export async function borrarCuenta(db: ClienteKasa, id: string): Promise<void> {
  const { error, count } = await db.from("cuenta_compartida").delete({ count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo borrar la cuenta. Vuelve a intentarlo.");
  if (count === 0) throw new ErrorKasa("Esta cuenta ya no existe o no la puedes borrar.");
}

/** Todos los movimientos de una cuenta, del más reciente al más antiguo. */
export async function listarMovimientosCuenta(db: ClienteKasa, cuentaId: string): Promise<MovimientoCuenta[]> {
  const movs: MovimientoCuenta[] = [];
  for (;;) {
    const { data, error } = await db.from("movimiento").select(COLUMNAS_MOVIMIENTO).eq("cuenta_id", cuentaId)
      .order("fecha", { ascending: false }).order("creado_en", { ascending: false }).order("id", { ascending: true })
      .range(movs.length, movs.length + FILAS_POR_PAGINA - 1);
    if (error) fallar(error, "No pudimos cargar los movimientos.");
    movs.push(...data.map((m) => aMovimiento(m as FilaMovimiento)));
    if (data.length < FILAS_POR_PAGINA) return movs;
  }
}

/**
 * Depósito, retiro o transferencia (RF-35), en un solo viaje que se puede repetir: `id` sale
 * de `nuevoId()` una vez por formulario.
 */
export async function registrarMovimientoCuenta(db: ClienteKasa, o: { id: string; cuentaId: string; borrador: BorradorMovimientoCuenta; hoy: string }): Promise<void> {
  const { id, cuentaId, borrador: b, hoy } = o;
  const problema = validarMovimientoCuenta(b, hoy, cuentaId);
  if (problema) throw new ErrorKasa(problema);
  const monto = centavosDesdeTexto(b.monto)!;
  const { error } = b.tipo === "transferencia"
    ? await db.rpc("transferir", { p_id: id, p_origen: cuentaId, p_destino: b.destinoId, p_monto: monto, p_fecha: b.fecha, p_nota: b.nota.trim() })
    : await db.rpc("guardar_movimiento", { p_id: id, p_cuenta: cuentaId, p_tipo: b.tipo, p_monto: monto, p_fecha: b.fecha, p_nota: b.nota.trim() });
  if (error) fallar(error, "No se pudo guardar el movimiento. Vuelve a intentarlo.");
}

/** Borra un movimiento a mano; una transferencia se va entera. El retiro de un gasto no se borra aquí. */
export async function borrarMovimientoCuenta(db: ClienteKasa, id: string): Promise<void> {
  const { error, count } = await db.from("movimiento").delete({ count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo borrar el movimiento. Vuelve a intentarlo.");
  if (count === 0) throw new ErrorKasa("Este movimiento ya no existe.");
}

/** Cuántos movimientos tiene una cuenta, para la confirmación de borrarla. */
export async function contarMovimientos(db: ClienteKasa, cuentaId: string): Promise<number> {
  const { count, error } = await db.from("movimiento").select("id", { count: "exact", head: true }).eq("cuenta_id", cuentaId);
  if (error) fallar(error, "No pudimos cargar la cuenta.");
  return count ?? 0;
}
