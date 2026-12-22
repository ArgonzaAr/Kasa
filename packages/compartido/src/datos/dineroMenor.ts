/**
 * Acceso a datos del dinero del Menor (SPEC 12), para móvil y web. Dar y borrar dinero es de
 * adultos (RLS); el Menor lee lo suyo y la base solo le responde su saldo.
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa } from "../db";
import { centavosDesdeTexto } from "../dinero";
import { validarDinero, type Asignacion, type BorradorDinero, type DineroMenor } from "../dominio/dineroMenor";
import type { Gasto } from "../dominio/gastos";
import { ErrorKasa } from "./familia";
import { COLUMNAS_GASTO, FILAS_POR_PAGINA, gastoDeFila } from "./gastos";

type ErrorPg = { message: string; code?: string };

function fallar(error: ErrorPg, porDefecto: string): never {
  if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
  if (error.code === "42501") throw new ErrorKasa("No tienes permiso para cambiar el dinero de un Menor.", error.code);
  if (error.code === "22023") throw new ErrorKasa(`${error.message}.`, error.code);
  if (error.code === "23514" && !/constraint/i.test(error.message)) throw new ErrorKasa(`${error.message}.`, error.code);
  throw new ErrorKasa(porDefecto, error.code);
}

type FilaAsignacion = { id: string; menor_id: string; monto_centavos: number; concepto: string | null; fecha: string; creado_por: string | null; creado_en: string };
const aAsignacion = (a: FilaAsignacion): Asignacion => ({
  id: a.id, menorId: a.menor_id, montoCentavos: Number(a.monto_centavos), concepto: a.concepto ?? "Dinero", fecha: a.fecha, creadoPor: a.creado_por,
  creadoEn: new Date(a.creado_en),
});

/** Asignado, gastado y saldo de un Menor. Si la base no responde nada (no es mío), ceros. */
export async function leerDineroMenor(db: ClienteKasa, familiaId: string, menorId: string): Promise<DineroMenor> {
  const { data, error } = await db.rpc("dinero_menor", { p_familia: familiaId, p_menor: menorId });
  if (error) fallar(error, "No pudimos cargar el dinero.");
  const f = data?.[0];
  return { asignadoCentavos: Number(f?.asignado_centavos ?? 0), gastadoCentavos: Number(f?.gastado_centavos ?? 0), saldoCentavos: Number(f?.saldo_centavos ?? 0) };
}

export async function listarAsignaciones(db: ClienteKasa, familiaId: string, menorId: string): Promise<Asignacion[]> {
  const { data, error } = await db.from("asignacion").select("id, menor_id, monto_centavos, concepto, fecha, creado_por, creado_en")
    .eq("familia_id", familiaId).eq("menor_id", menorId).order("fecha", { ascending: false }).limit(FILAS_POR_PAGINA);
  if (error) fallar(error, "No pudimos cargar lo que se le ha dado.");
  return (data ?? []).map((a) => aAsignacion(a as FilaAsignacion));
}

/** Los gastos que pagó el Menor y los que se hicieron para él. */
export async function listarGastosDelMenor(db: ClienteKasa, familiaId: string, menorId: string): Promise<Gasto[]> {
  const { data, error } = await db.from("gasto").select(COLUMNAS_GASTO).eq("familia_id", familiaId)
    .or(`pago_usuario_id.eq.${menorId},beneficiario_id.eq.${menorId}`).order("fecha", { ascending: false }).limit(FILAS_POR_PAGINA);
  if (error) fallar(error, "No pudimos cargar sus gastos.");
  return (data ?? []).map(gastoDeFila);
}

/** Da dinero a un Menor (RF-40), en un solo viaje que se puede repetir con el id del formulario. */
export async function darDinero(db: ClienteKasa, o: { id: string; familiaId: string; menorId: string; borrador: BorradorDinero; hoy: string }): Promise<Asignacion> {
  const problema = validarDinero(o.borrador, o.hoy);
  if (problema) throw new ErrorKasa(problema);
  const { data, error } = await db.rpc("dar_dinero", {
    p_id: o.id, p_familia: o.familiaId, p_menor: o.menorId, p_monto: centavosDesdeTexto(o.borrador.monto)!, p_concepto: o.borrador.concepto.trim(),
    p_fecha: o.borrador.fecha,
  });
  if (error) fallar(error, "No se pudo guardar. Vuelve a intentarlo.");
  return aAsignacion(data as unknown as FilaAsignacion);
}

export async function borrarAsignacion(db: ClienteKasa, id: string): Promise<void> {
  const { error, count } = await db.from("asignacion").delete({ count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo borrar. Vuelve a intentarlo.");
  if (count === 0) throw new ErrorKasa("Esto ya no existe o no lo puedes borrar.");
}
