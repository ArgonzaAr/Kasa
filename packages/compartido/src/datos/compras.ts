/**
 * Registrar la compra de una lista como gasto (SPEC 09), para móvil y web. La base crea el
 * gasto y liga los artículos en una sola transacción (`registrar_compra`); quién puede lo
 * decide ella: un adulto, en una lista de Compras de la familia.
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa } from "../db";
import { centavosDesdeTexto } from "../dinero";
import { divisionParaGuardar, validarDivision, type BorradorDivision } from "../dominio/division";
import { validarGasto, type BorradorGasto } from "../dominio/gastos";
import { ErrorKasa } from "./familia";
import { editarGasto, gastoCoincide, leerGastoGuardado, type GastoGuardado } from "./gastos";

type ErrorPg = { message: string; code?: string };

function fallar(error: ErrorPg): never {
  if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
  if (error.code === "P0001") throw new ErrorKasa("Alguien ya registró parte de esta compra. Revisa la lista.", error.code);
  if (error.code === "42501") throw new ErrorKasa("No tienes permiso para registrar esta compra como gasto.", error.code);
  // Reglas propias de registrar_compra y guardar_gasto, ya en español.
  if (error.code === "22023" || error.code === "P0002") throw new ErrorKasa(`${error.message}.`, error.code);
  if (error.code === "23514" && !/constraint/i.test(error.message)) throw new ErrorKasa(`${error.message}.`, error.code);
  throw new ErrorKasa("No se pudo registrar la compra. Vuelve a intentarlo.", error.code);
}

interface DatosCompra {
  /** De `nuevoId()`, una vez por formulario: reintentar no crea otro gasto. */
  id: string;
  familiaId: string;
  listaId: string;
  /** Los artículos tachados sin ligar que había al abrir el formulario. */
  articulos: string[];
  borrador: BorradorGasto;
  /** El día local del dispositivo. */
  hoy: string;
  division?: BorradorDivision;
}

/**
 * Crea el gasto y liga los artículos (RF-49). Si alguien ya registró parte de la compra, no
 * guarda nada y lo dice. Si un reintento encuentra el gasto con otros datos, queda lo último.
 */
export async function registrarCompra(db: ClienteKasa, datos: DatosCompra): Promise<GastoGuardado & { ligados: number }> {
  const { id, familiaId, listaId, articulos, borrador, hoy, division } = datos;
  const problema = validarGasto(borrador, hoy) ?? (division ? validarDivision(division) : null);
  if (problema) throw new ErrorKasa(problema);
  if (articulos.length === 0) throw new ErrorKasa("No hay artículos tachados que registrar.");
  const { data, error } = await db.rpc("registrar_compra", {
    p_id: id,
    p_lista: listaId,
    p_articulos: articulos,
    p_monto: centavosDesdeTexto(borrador.monto)!,
    // Los tipos generados no dicen qué argumentos aceptan null.
    p_categoria: borrador.categoriaId as string,
    p_pago: (borrador.pagoUsuarioId || null) as string,
    p_beneficiario: borrador.beneficiarioId as string,
    p_fecha: borrador.fecha,
    p_nota: borrador.nota.trim(),
    ...(division ? { p_division: divisionParaGuardar(division) } : {}),
  });
  if (error) fallar(error);
  const ligados = Number((data as { articulos?: number } | null)?.articulos ?? 0);
  const guardado = leerGastoGuardado(data);
  if (gastoCoincide(guardado.gasto, borrador)) return { ...guardado, ligados };
  return { ...(await editarGasto(db, { id, familiaId, borrador, hoy, division })), ligados };
}

/** De qué lista salió un gasto y cuántos artículos tiene, o null si no salió de una que pueda ver. */
export async function compraDeGasto(db: ClienteKasa, gastoId: string): Promise<{ listaId: string; nombreLista: string; cantidad: number } | null> {
  const { data, error } = await db.from("articulo_lista").select("lista_id, lista:lista_id (nombre)").eq("gasto_id", gastoId);
  if (error) {
    if (error.code === "22P02") return null;
    throw new ErrorKasa("No pudimos cargar de qué lista salió el gasto.", error.code);
  }
  const primero = data?.[0];
  if (!primero) return null;
  return { listaId: primero.lista_id, nombreLista: primero.lista?.nombre ?? "la lista", cantidad: data.length };
}
