/**
 * Acceso a datos de las cuentas por pagar (SPEC 11), para móvil y web. Pagar, deshacer y la
 * siguiente de una que se repite los hace la base, en una transacción; solo adultos (RLS).
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa } from "../db";
import { centavosDesdeTexto, MONEDAS_V1, type Moneda } from "../dinero";
import { claveDia } from "../dominio/calendario";
import { diaDeGasto } from "../dominio/gastos";
import {
  validarCuentaPorPagar, validarPago, type BorradorCuentaPorPagar, type BorradorPago, type CuentaPorPagar, type EstadoCuentaPorPagar,
  type Repeticion,
} from "../dominio/porPagar";
import { ErrorKasa } from "./familia";

type ErrorPg = { message: string; code?: string };

function fallar(error: ErrorPg, porDefecto: string): never {
  if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
  if (error.code === "42501") throw new ErrorKasa("No tienes permiso para cambiar las cuentas por pagar.", error.code);
  if (error.code === "22023" || error.code === "P0002") throw new ErrorKasa(`${error.message}.`, error.code);
  if (error.code === "23514" && !/constraint/i.test(error.message)) throw new ErrorKasa(`${error.message}.`, error.code);
  throw new ErrorKasa(porDefecto, error.code);
}

type Fila = {
  id: string; nombre: string; monto_centavos: number; moneda: string; fecha_limite: string; regla_repeticion: string | null;
  aviso_dias: number | null; estado: EstadoCuentaPorPagar; gasto_id: string | null; pagada_por: string | null; pagada_en: string | null;
};
const COLUMNAS = "id, nombre, monto_centavos, moneda, fecha_limite, regla_repeticion, aviso_dias, estado, gasto_id, pagada_por, pagada_en";
const aMoneda = (m: string): Moneda => MONEDAS_V1.find((x) => x === m) ?? "MXN";
const aCuenta = (f: Fila): CuentaPorPagar => ({
  id: f.id, nombre: f.nombre, montoCentavos: Number(f.monto_centavos), moneda: aMoneda(f.moneda), fechaLimite: f.fecha_limite,
  regla: (f.regla_repeticion as Repeticion | null) ?? null, avisoDias: f.aviso_dias, estado: f.estado, gastoId: f.gasto_id,
  pagadaPor: f.pagada_por, pagadaEn: f.pagada_en,
});

/** Las abiertas y las pagadas de los últimos 60 días. `hoy` es el día local. */
export async function listarCuentasPorPagar(db: ClienteKasa, familiaId: string, hoy: string): Promise<CuentaPorPagar[]> {
  const desde = claveDia(new Date(diaDeGasto(hoy).getTime() - 60 * 86_400_000));
  const { data, error } = await db.from("cuenta_por_pagar").select(COLUMNAS).eq("familia_id", familiaId)
    .or(`estado.neq.pagada,pagada_en.gte.${desde}`).order("fecha_limite", { ascending: true }).limit(1000);
  if (error) fallar(error, "No pudimos cargar las cuentas por pagar.");
  return (data ?? []).map((f) => aCuenta(f as Fila));
}

export async function obtenerCuentaPorPagar(db: ClienteKasa, id: string): Promise<CuentaPorPagar | null> {
  const { data, error } = await db.from("cuenta_por_pagar").select(COLUMNAS).eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02") return null;
    fallar(error, "No pudimos cargar la cuenta por pagar.");
  }
  return data ? aCuenta(data as Fila) : null;
}

/** Alta (con el id del formulario, repetible) o edición, en un solo viaje. */
export async function guardarCuentaPorPagar(db: ClienteKasa, o: { id: string; nuevo: boolean; familiaId: string; borrador: BorradorCuentaPorPagar }): Promise<CuentaPorPagar> {
  const b = o.borrador;
  const problema = validarCuentaPorPagar(b);
  if (problema) throw new ErrorKasa(problema);
  const { data, error } = await db.rpc("guardar_cuenta_por_pagar", {
    p_id: o.id, p_nuevo: o.nuevo, p_familia: o.familiaId, p_nombre: b.nombre.trim(), p_monto: centavosDesdeTexto(b.monto)!,
    // Los tipos generados no dicen qué argumentos aceptan null.
    p_fecha_limite: b.fechaLimite, p_regla: b.regla as string, p_aviso_dias: b.avisoDias as number,
  });
  if (error) fallar(error, "No se pudo guardar la cuenta por pagar. Vuelve a intentarlo.");
  return aCuenta(data as unknown as Fila);
}

/**
 * Marca pagada (RF-31): con el gasto (id de `nuevoId()`, una vez por formulario) y la
 * siguiente si se repite, sin duplicar aunque se repita.
 */
export async function pagarCuenta(db: ClienteKasa, o: { id: string; gastoId: string; borrador: BorradorPago; hoy: string }): Promise<CuentaPorPagar> {
  const b = o.borrador;
  const problema = validarPago(b, o.hoy);
  if (problema) throw new ErrorKasa(problema);
  const { data, error } = await db.rpc("pagar_cuenta", {
    p_id: o.id, p_gasto: o.gastoId, p_pago: b.pagoId, p_fecha: b.fecha, p_monto: centavosDesdeTexto(b.monto)!,
    p_cuenta: (b.registrarGasto ? b.cuentaId : null) as string, p_registrar_gasto: b.registrarGasto, p_categoria: b.categoriaId as string,
  });
  if (error) fallar(error, "No se pudo registrar el pago. Vuelve a intentarlo.");
  return aCuenta(data as unknown as Fila);
}

export async function deshacerPago(db: ClienteKasa, id: string): Promise<CuentaPorPagar> {
  const { data, error } = await db.rpc("deshacer_pago", { p_id: id });
  if (error) fallar(error, "No se pudo deshacer el pago. Vuelve a intentarlo.");
  return aCuenta(data as unknown as Fila);
}

export async function borrarCuentaPorPagar(db: ClienteKasa, id: string): Promise<void> {
  const { error, count } = await db.from("cuenta_por_pagar").delete({ count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo borrar. Vuelve a intentarlo.");
  if (count === 0) throw new ErrorKasa("Esta cuenta por pagar ya no existe.");
}

/** Para Inicio (RF-11): lo vencido y lo que vence en 7 días. A un Menor, nada. */
export async function leerResumenPorPagar(db: ClienteKasa, familiaId: string, hoy: string): Promise<CuentaPorPagar[]> {
  const { data, error } = await db.rpc("resumen_por_pagar", { p_familia: familiaId, p_hoy: hoy });
  if (error) fallar(error, "No pudimos cargar lo que hay por pagar.");
  return (data ?? []).map((f) => ({
    id: f.id, nombre: f.nombre, montoCentavos: Number(f.monto_centavos), moneda: "MXN" as Moneda, fechaLimite: f.fecha_limite, regla: null,
    avisoDias: null, estado: f.estado, gastoId: null, pagadaPor: null, pagadaEn: null,
  }));
}
