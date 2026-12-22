/**
 * Acceso a datos de familia, integrantes, invitaciones y perfil.
 * Lo usan móvil y web. Cada función lanza ErrorKasa con un mensaje en español.
 */
import type { ClienteKasa, Database } from "../db";
import type { ColorIntegrante } from "../tokens";
import type { ResultadoInvitacion, Rol } from "../dominio";
import { mensajeInvitacion } from "../dominio";

export class ErrorKasa extends Error {
  constructor(mensaje: string, readonly codigo?: string) {
    super(mensaje);
  }
}

type ErrorPg = { message: string; code?: string; hint?: string | null } | null;

function lanzar(error: ErrorPg, porDefecto = "Algo salió mal. Vuelve a intentarlo."): never {
  if (!error) throw new ErrorKasa(porDefecto);
  // Los mensajes de las funciones de la base ya están en español (errcode P0001, 42501, 23505, 22023, P0002).
  const propio = ["P0001", "P0002", "42501", "23505", "22023", "28000"].includes(error.code ?? "");
  throw new ErrorKasa(propio ? error.message : porDefecto, error.hint ?? error.code);
}

export interface MiFamilia {
  id: string;
  nombre: string;
  zonaHoraria: string;
  rol: Rol;
}

/** La familia de quien inició sesión, o null si aún no tiene. */
export async function obtenerMiFamilia(db: ClienteKasa, usuarioId: string): Promise<MiFamilia | null> {
  const { data, error } = await db
    .from("membresia")
    .select("rol, familia:familia_id (id, nombre, zona_horaria)")
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) lanzar(error);
  if (!data?.familia) return null;
  return { id: data.familia.id, nombre: data.familia.nombre, zonaHoraria: data.familia.zona_horaria, rol: data.rol };
}

export async function crearFamilia(db: ClienteKasa, nombre: string): Promise<string> {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  if (!limpio) throw new ErrorKasa("Escribe el nombre de tu familia.");
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Mexico_City";
  const { data, error } = await db.rpc("crear_familia", { p_nombre: limpio, p_zona_horaria: zona });
  if (error) lanzar(error);
  return data;
}

export async function aceptarInvitacion(db: ClienteKasa, codigo: string): Promise<string> {
  const { data, error } = await db.rpc("aceptar_invitacion", { p_codigo: codigo });
  if (error) lanzar(error);
  const r = data as { resultado: ResultadoInvitacion; familia_id?: string };
  if (r.resultado !== "aceptada") throw new ErrorKasa(mensajeInvitacion[r.resultado], r.resultado);
  return r.familia_id!;
}

export interface Invitacion {
  id: string;
  codigo: string;
  rol: Rol;
  venceEn: Date;
}

export async function crearInvitacion(db: ClienteKasa, rol: Exclude<Rol, "menor"> = "miembro"): Promise<Invitacion> {
  const { data, error } = await db.rpc("crear_invitacion", { p_rol: rol });
  if (error) lanzar(error);
  const fila = data?.[0];
  if (!fila) throw new ErrorKasa("No se pudo crear la invitación.");
  return { id: fila.id, codigo: fila.codigo, rol, venceEn: new Date(fila.vence_en) };
}

/** Invitaciones vigentes (no aceptadas, no canceladas y sin vencer). Solo las ve un Administrador. */
export async function listarInvitacionesVigentes(db: ClienteKasa): Promise<Invitacion[]> {
  const { data, error } = await db
    .from("invitacion")
    .select("id, codigo, rol, vence_en")
    .eq("estado", "vigente")
    .gt("vence_en", new Date().toISOString())
    .order("vence_en", { ascending: false });
  if (error) lanzar(error);
  return (data ?? []).map((i) => ({ id: i.id, codigo: i.codigo, rol: i.rol, venceEn: new Date(i.vence_en) }));
}

export async function cancelarInvitacion(db: ClienteKasa, id: string): Promise<void> {
  const { error } = await db.rpc("cancelar_invitacion", { p_id: id });
  if (error) lanzar(error);
}

export interface Integrante {
  id: string;
  nombre: string;
  color: ColorIntegrante | null;
  fotoRuta: string | null;
  fechaNacimiento: string | null;
  rol: Rol;
  desde: Date;
}

const ORDEN_ROL: Record<Rol, number> = { administrador: 0, miembro: 1, menor: 2 };

export async function listarIntegrantes(db: ClienteKasa, familiaId: string): Promise<Integrante[]> {
  const { data, error } = await db
    .from("membresia")
    .select("rol, desde, usuario:usuario_id (id, nombre, color, foto_ruta, fecha_nacimiento)")
    .eq("familia_id", familiaId);
  if (error) lanzar(error);
  return (data ?? [])
    .filter((m) => m.usuario)
    .map((m) => ({
      id: m.usuario!.id,
      nombre: m.usuario!.nombre,
      color: m.usuario!.color,
      fotoRuta: m.usuario!.foto_ruta,
      fechaNacimiento: m.usuario!.fecha_nacimiento,
      rol: m.rol,
      desde: new Date(m.desde),
    }))
    .sort((a, b) => ORDEN_ROL[a.rol] - ORDEN_ROL[b.rol] || a.desde.getTime() - b.desde.getTime());
}

export async function cambiarRol(db: ClienteKasa, usuarioId: string, rol: Rol): Promise<void> {
  const { error } = await db.rpc("cambiar_rol", { p_usuario: usuarioId, p_rol: rol });
  if (error) lanzar(error);
}

export async function quitarIntegrante(db: ClienteKasa, usuarioId: string): Promise<void> {
  const { error } = await db.rpc("quitar_miembro", { p_usuario: usuarioId });
  if (error) lanzar(error);
}

export type CambiosPerfil = Partial<Pick<Database["public"]["Tables"]["usuario"]["Update"],
  "nombre" | "color" | "foto_ruta" | "fecha_nacimiento">>;

export async function obtenerPerfil(db: ClienteKasa, usuarioId: string) {
  const { data, error } = await db.from("usuario").select("id, nombre, color, foto_ruta, fecha_nacimiento").eq("id", usuarioId).single();
  if (error) lanzar(error);
  return data;
}

/** Lo que muestra la ficha de quien usa la app en la barra (SPEC 14): nombre, color y foto. */
export async function obtenerFicha(db: ClienteKasa, usuarioId: string) {
  const { data, error } = await db.from("usuario").select("nombre, color, foto_ruta").eq("id", usuarioId).single();
  if (error) lanzar(error);
  return data;
}

export async function actualizarPerfil(db: ClienteKasa, usuarioId: string, cambios: CambiosPerfil): Promise<void> {
  if (cambios.nombre !== undefined && !cambios.nombre.trim()) throw new ErrorKasa("Escribe tu nombre.");
  const { error } = await db.from("usuario").update(cambios).eq("id", usuarioId);
  if (error) lanzar(error);
}

/** Foto de perfil: bucket privado avatares, ruta <usuario>/avatar.jpg (ADR-007). */
export const rutaAvatar = (usuarioId: string) => `${usuarioId}/avatar.jpg`;

export async function subirAvatar(db: ClienteKasa, usuarioId: string, archivo: Blob | ArrayBuffer): Promise<string> {
  const ruta = rutaAvatar(usuarioId);
  const { error } = await db.storage.from("avatares").upload(ruta, archivo, { upsert: true, contentType: "image/jpeg" });
  if (error) throw new ErrorKasa("No se pudo subir la foto. Prueba con otra imagen de menos de 2 MB.");
  await actualizarPerfil(db, usuarioId, { foto_ruta: ruta });
  return ruta;
}

/** Enlace firmado de corta vida para mostrar una foto (1 hora). */
export async function urlAvatar(db: ClienteKasa, ruta: string): Promise<string | null> {
  const { data } = await db.storage.from("avatares").createSignedUrl(ruta, 3600);
  return data?.signedUrl ?? null;
}

/** Cuentas de Menor: las crea, cambia contraseña o elimina la función menores (ADR-003). */
export type AccionMenor =
  | { accion: "crear"; nombre: string; usuario: string; contrasena: string; color?: ColorIntegrante }
  | { accion: "cambiar_contrasena"; menorId: string; contrasena: string }
  | { accion: "eliminar"; menorId: string };

export async function gestionarMenor(db: ClienteKasa, accion: AccionMenor): Promise<{ menorId?: string }> {
  const { data, error } = await db.functions.invoke("menores", { body: accion });
  if (error) {
    let mensaje = "No se pudo completar. Vuelve a intentarlo.";
    try {
      const cuerpo = await (error as { context?: Response }).context?.json();
      if (cuerpo?.error) mensaje = cuerpo.error;
    } catch {
      /* sin cuerpo */
    }
    throw new ErrorKasa(mensaje);
  }
  return data ?? {};
}
