/**
 * Acceso a datos de las finanzas personales (SPEC 13), para móvil y web. La base solo deja
 * ver y cambiar lo propio (RLS de `movimiento_personal`). Cada función lanza ErrorKasa con un
 * mensaje claro en español.
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa, type Database } from "../db";
import { centavosDesdeTexto, MONEDAS_V1 } from "../dinero";
import { limitesMesPersonal, validarMovimiento, type BorradorMovimiento, type MovimientoPersonal } from "../dominio/finanzasPersonales";
import { ErrorKasa } from "./familia";

/** Tope de filas por respuesta de la API (`max_rows`): un mes más largo se lee en varias páginas. */
const POR_PAGINA = 1000;

const COLUMNAS = "id, tipo, categoria, monto_centavos, moneda, fecha, nota, creado_en";
type Fila = Omit<Database["public"]["Tables"]["movimiento_personal"]["Row"], "usuario_id">;

const aMovimiento = (f: Fila): MovimientoPersonal => ({
  id: f.id,
  tipo: f.tipo,
  categoria: f.categoria,
  montoCentavos: Number(f.monto_centavos),
  moneda: MONEDAS_V1.find((m) => m === f.moneda) ?? "MXN",
  fecha: f.fecha,
  nota: f.nota,
  creadoEn: new Date(f.creado_en),
});

function fallar(error: { message: string; code?: string }, porDefecto: string): never {
  if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
  if (error.code === "42501") throw new ErrorKasa("No puedes cambiar este movimiento.", error.code);
  throw new ErrorKasa(porDefecto, error.code);
}

/** Mis movimientos de un mes ("2026-12"), completos: el resumen es la suma de lo que se lee. */
export async function leerMovimientosDelMes(db: ClienteKasa, usuarioId: string, mes: string): Promise<MovimientoPersonal[]> {
  const { desde, hasta } = limitesMesPersonal(mes);
  const movimientos: MovimientoPersonal[] = [];
  for (;;) {
    const { data, error } = await db.from("movimiento_personal").select(COLUMNAS).eq("usuario_id", usuarioId).gte("fecha", desde).lt("fecha", hasta)
      .order("fecha", { ascending: false }).order("creado_en", { ascending: false }).order("id", { ascending: true })
      .range(movimientos.length, movimientos.length + POR_PAGINA - 1);
    if (error) fallar(error, "No pudimos cargar tus movimientos.");
    movimientos.push(...data.map(aMovimiento));
    if (data.length < POR_PAGINA) return movimientos;
  }
}

/** Un movimiento mío, o null si no existe o no es mío. */
export async function obtenerMovimiento(db: ClienteKasa, id: string): Promise<MovimientoPersonal | null> {
  const { data, error } = await db.from("movimiento_personal").select(COLUMNAS).eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02") return null; // id mal escrito en la dirección
    fallar(error, "No pudimos cargar el movimiento.");
  }
  return data ? aMovimiento(data) : null;
}

interface DatosMovimiento {
  id: string;
  borrador: BorradorMovimiento;
  /** El día local del dispositivo. */
  hoy: string;
}

function columnasDe({ borrador: b, hoy }: DatosMovimiento) {
  const problema = validarMovimiento(b, hoy);
  if (problema) throw new ErrorKasa(problema);
  return { tipo: b.tipo, categoria: b.categoria, monto_centavos: centavosDesdeTexto(b.monto)!, fecha: b.fecha, nota: b.nota.trim() || null };
}

/**
 * Registra un movimiento. El `id` se crea una vez por formulario: si no hubo respuesta pero sí
 * se guardó, volver a tocar Guardar deja el mismo movimiento con lo último que se escribió.
 */
export async function crearMovimiento(db: ClienteKasa, datos: DatosMovimiento & { usuarioId: string }): Promise<MovimientoPersonal> {
  const { data, error } = await db.from("movimiento_personal")
    .upsert({ id: datos.id, usuario_id: datos.usuarioId, ...columnasDe(datos) }).select(COLUMNAS).single();
  if (error) fallar(error, "No se pudo guardar el movimiento. Vuelve a intentarlo.");
  return aMovimiento(data);
}

/** Guarda los cambios. Si ya se borró (por ejemplo, desde otro dispositivo), avisa y no lo revive. */
export async function editarMovimiento(db: ClienteKasa, datos: DatosMovimiento): Promise<MovimientoPersonal> {
  const { data, error } = await db.from("movimiento_personal").update(columnasDe(datos)).eq("id", datos.id).select(COLUMNAS).maybeSingle();
  if (error) fallar(error, "No se pudo guardar el movimiento. Vuelve a intentarlo.");
  if (!data) throw new ErrorKasa("Este movimiento ya no existe.", "sin_fila");
  return aMovimiento(data);
}

export async function borrarMovimiento(db: ClienteKasa, id: string): Promise<void> {
  const { data, error } = await db.from("movimiento_personal").delete().eq("id", id).select("id");
  if (error) fallar(error, "No se pudo borrar el movimiento. Vuelve a intentarlo.");
  if (!data.length) throw new ErrorKasa("Este movimiento ya no existe.", "sin_fila");
}
