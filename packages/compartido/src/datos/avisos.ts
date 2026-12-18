/**
 * Acceso a datos de Avisos (SPEC 05), para móvil y web. Qué avisar y a quién lo decide la
 * base (disparadores y la función avisos); aquí solo se lee la bandeja, se marcan como
 * leídos, se guardan las preferencias y se registra el teléfono.
 * Cada función lanza ErrorKasa con un mensaje claro.
 */
import type { ClienteKasa } from "../db";
import { rutaDeAviso, TIPOS_AVISO, type Aviso, type TipoAviso } from "../dominio/avisos";
import { ErrorKasa } from "./familia";

/** Los avisos más recientes en la bandeja. */
export const MAXIMO_AVISOS = 30;

const esTipo = (t: string): t is TipoAviso => (TIPOS_AVISO as readonly string[]).includes(t);

/** Mis avisos, los más nuevos primero. */
export async function listarAvisos(db: ClienteKasa, maximo = MAXIMO_AVISOS): Promise<Aviso[]> {
  const { data, error } = await db.from("aviso").select("id, tipo, titulo, cuerpo, datos, leido, creado_en, actualizado_en")
    .order("actualizado_en", { ascending: false }).order("id").limit(maximo);
  if (error) throw new ErrorKasa("No pudimos cargar tus avisos.", error.code);
  return (data ?? []).filter((f) => esTipo(f.tipo)).map((f) => ({
    id: f.id,
    tipo: f.tipo as TipoAviso,
    titulo: f.titulo,
    cuerpo: f.cuerpo,
    ruta: rutaDeAviso(f.datos),
    leido: f.leido,
    creadoEn: f.actualizado_en ?? f.creado_en,
  }));
}

/** Marca como leídos esos avisos, o todos los míos si no se dicen cuáles. */
export async function marcarLeidos(db: ClienteKasa, ids?: readonly string[]): Promise<void> {
  let consulta = db.from("aviso").update({ leido: true }).eq("leido", false);
  if (ids) {
    if (!ids.length) return;
    consulta = consulta.in("id", [...ids]);
  }
  const { error } = await consulta;
  if (error) throw new ErrorKasa("No se pudieron marcar como leídos. Vuelve a intentarlo.", error.code);
}

/** Mis preferencias guardadas. Lo que no tiene fila está activo (ver preferenciasCompletas). */
export async function leerPreferencias(db: ClienteKasa): Promise<Partial<Record<TipoAviso, boolean>>> {
  const { data, error } = await db.from("preferencia_aviso").select("tipo, activo");
  if (error) throw new ErrorKasa("No pudimos cargar tus preferencias.", error.code);
  return Object.fromEntries((data ?? []).filter((f) => esTipo(f.tipo)).map((f) => [f.tipo, f.activo]));
}

/** Prende o apaga un tipo de aviso para mí. */
export async function guardarPreferencia(db: ClienteKasa, usuarioId: string, tipo: TipoAviso, activo: boolean): Promise<void> {
  const { error } = await db.from("preferencia_aviso").upsert({ usuario_id: usuarioId, tipo, activo }, { onConflict: "usuario_id,tipo" });
  if (error) throw new ErrorKasa("No se pudo guardar. Vuelve a intentarlo.", error.code);
}

/** Registra este teléfono para recibir push. Si era de otra persona, pasa a quien inició sesión. */
export async function registrarDispositivo(db: ClienteKasa, token: string, plataforma: "ios" | "android"): Promise<void> {
  const { error } = await db.rpc("registrar_dispositivo", { p_token: token, p_plataforma: plataforma });
  if (error) throw new ErrorKasa("No pudimos activar los avisos en este teléfono.", error.code);
}

/** Deja de mandar push a este teléfono (al cerrar sesión). */
export async function olvidarDispositivo(db: ClienteKasa, token: string): Promise<void> {
  const { error } = await db.from("dispositivo_push").delete().eq("token_expo", token);
  if (error) throw new ErrorKasa("No pudimos desactivar los avisos en este teléfono.", error.code);
}
