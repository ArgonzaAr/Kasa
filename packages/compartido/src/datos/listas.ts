/**
 * Listas familiares y personales (RF-19 a RF-21, RF-47, RF-48). Lo usan móvil y web.
 * Quién agregó y quién marcó lo pone la base con la sesión (migración 20261216140001);
 * los permisos por rol viven en las políticas RLS. Cada función lanza ErrorKasa.
 */
import type { ClienteKasa } from "../db";
import type { ColorIntegrante } from "../tokens";
import {
  cantidadANumero, limpiarTexto, llevaPrecio, validarArticulo, validarNombreLista, totalTachados,
  type TipoLista, type Visibilidad,
} from "../dominio/listas";
import { ErrorKasa, listarIntegrantes } from "./familia";

type ErrorPg = { message: string; code?: string; hint?: string | null } | null;

function fallar(error: ErrorPg, porDefecto = "Algo salió mal. Vuelve a intentarlo."): never {
  const mensaje = error?.message ?? "";
  // RLS y permisos de columna responden en inglés; las reglas propias de la base, en español.
  if (error?.code === "42501" && /row-level security|permission denied/i.test(mensaje)) {
    throw new ErrorKasa("No tienes permiso para cambiar esta lista.", error.code);
  }
  const propio = ["P0001", "22023", "42501"].includes(error?.code ?? "");
  throw new ErrorKasa(propio ? mensaje : porDefecto, error?.code);
}

export interface Lista {
  id: string;
  nombre: string;
  tipo: TipoLista;
  visibilidad: Visibilidad;
  duenioId: string;
  creadoEn: Date;
}

export interface ResumenLista extends Lista {
  pendientes: number;
  hechos: number;
  /** Total de lo tachado y aún sin gasto (solo Compras), en centavos. */
  totalCentavos: number;
}

export interface Articulo {
  id: string;
  listaId: string;
  texto: string;
  hecho: boolean;
  hechoPor: string | null;
  agregadoPor: string | null;
  precioCentavos: number | null;
  cantidad: number | null;
  gastoId: string | null;
  creadoEn: Date;
}

type FilaLista = { id: string; nombre: string; tipo: TipoLista; visibilidad: Visibilidad; duenio_id: string; creado_en: string };
const aLista = (l: FilaLista): Lista => ({
  id: l.id, nombre: l.nombre, tipo: l.tipo, visibilidad: l.visibilidad, duenioId: l.duenio_id, creadoEn: new Date(l.creado_en),
});

type FilaArticulo = {
  id: string; lista_id: string; texto: string; hecho: boolean; hecho_por: string | null; agregado_por: string | null;
  precio_centavos: number | null; cantidad: number | null; gasto_id: string | null; creado_en: string;
};
const COLUMNAS_ARTICULO = "id, lista_id, texto, hecho, hecho_por, agregado_por, precio_centavos, cantidad, gasto_id, creado_en";
const aArticulo = (a: FilaArticulo): Articulo => ({
  id: a.id, listaId: a.lista_id, texto: a.texto, hecho: a.hecho, hechoPor: a.hecho_por, agregadoPor: a.agregado_por,
  precioCentavos: a.precio_centavos, cantidad: a.cantidad == null ? null : Number(a.cantidad), gastoId: a.gasto_id,
  creadoEn: new Date(a.creado_en),
});

/** Pendientes primero en orden de llegada; luego los hechos. */
export function ordenarArticulos(articulos: readonly Articulo[]): Articulo[] {
  return [...articulos].sort((a, b) => Number(a.hecho) - Number(b.hecho) || a.creadoEn.getTime() - b.creadoEn.getTime() || a.id.localeCompare(b.id));
}

/** Las listas que puedo ver: las de mi familia y mis personales (RLS). Familiares primero. */
export async function listarListas(db: ClienteKasa): Promise<ResumenLista[]> {
  const { data, error } = await db
    .from("lista")
    .select("id, nombre, tipo, visibilidad, duenio_id, creado_en, articulos:articulo_lista (hecho, precio_centavos, cantidad, gasto_id)")
    .order("creado_en", { ascending: true });
  if (error) fallar(error, "No pudimos cargar las listas.");
  return (data ?? [])
    .map((l) => {
      const articulos = (l.articulos ?? []).map((a) => ({
        hecho: a.hecho, precioCentavos: a.precio_centavos, cantidad: a.cantidad == null ? null : Number(a.cantidad), gastoId: a.gasto_id,
      }));
      const hechos = articulos.filter((a) => a.hecho).length;
      return {
        ...aLista(l),
        pendientes: articulos.length - hechos,
        hechos,
        totalCentavos: llevaPrecio(l.tipo) ? totalTachados(articulos) : 0,
      };
    })
    .sort((a, b) => Number(a.visibilidad === "personal") - Number(b.visibilidad === "personal"));
}

/** Una lista, o null si no existe o no la puedo ver. */
export async function obtenerLista(db: ClienteKasa, id: string): Promise<Lista | null> {
  const { data, error } = await db.from("lista").select("id, nombre, tipo, visibilidad, duenio_id, creado_en").eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02") return null; // id mal escrito en la dirección
    fallar(error, "No pudimos cargar la lista.");
  }
  return data ? aLista(data) : null;
}

export async function listarArticulos(db: ClienteKasa, listaId: string): Promise<Articulo[]> {
  const { data, error } = await db.from("articulo_lista").select(COLUMNAS_ARTICULO).eq("lista_id", listaId)
    .order("creado_en", { ascending: true });
  if (error) fallar(error, "No pudimos cargar los artículos.");
  return ordenarArticulos((data ?? []).map(aArticulo));
}

export interface DatosLista {
  nombre: string;
  tipo: TipoLista;
  visibilidad: Visibilidad;
}

/** Crea una lista. Familiar: de mi familia; Personal: sin familia, sigue a su dueño (RN-15). */
export async function crearLista(db: ClienteKasa, usuarioId: string, familiaId: string, datos: DatosLista): Promise<string> {
  const e = validarNombreLista(datos.nombre);
  if (e) throw new ErrorKasa(e);
  const { data, error } = await db.from("lista").insert({
    nombre: limpiarTexto(datos.nombre),
    tipo: datos.tipo,
    visibilidad: datos.visibilidad,
    duenio_id: usuarioId,
    familia_id: datos.visibilidad === "familiar" ? familiaId : null,
  }).select("id").single();
  if (error) fallar(error, "No se pudo crear la lista.");
  return data.id;
}

/** Cambia nombre o tipo; la visibilidad solo la cambia el dueño (la base lo revisa). */
export async function actualizarLista(db: ClienteKasa, id: string, familiaId: string, cambios: Partial<DatosLista>): Promise<void> {
  if (cambios.nombre !== undefined) {
    const e = validarNombreLista(cambios.nombre);
    if (e) throw new ErrorKasa(e);
  }
  const { error, count } = await db.from("lista").update({
    ...(cambios.nombre !== undefined ? { nombre: limpiarTexto(cambios.nombre) } : {}),
    ...(cambios.tipo ? { tipo: cambios.tipo } : {}),
    ...(cambios.visibilidad ? { visibilidad: cambios.visibilidad, familia_id: cambios.visibilidad === "familiar" ? familiaId : null } : {}),
  }, { count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo guardar la lista.");
  if (count === 0) throw new ErrorKasa("Esta lista ya no existe o no la puedes cambiar.");
}

export async function borrarLista(db: ClienteKasa, id: string): Promise<void> {
  const { error, count } = await db.from("lista").delete({ count: "exact" }).eq("id", id);
  if (error) fallar(error, "No se pudo borrar la lista.");
  if (count === 0) throw new ErrorKasa("Esta lista ya no existe o no la puedes borrar.");
}

export interface DatosArticulo {
  texto: string;
  /** Solo en Compras. */
  precioCentavos?: number | null;
  /** Milésimas (1.5 = 1500). Solo en Compras. */
  cantidadMilesimas?: number | null;
}

function columnasArticulo(d: Partial<DatosArticulo>) {
  return {
    ...(d.texto !== undefined ? { texto: limpiarTexto(d.texto) } : {}),
    ...(d.precioCentavos !== undefined ? { precio_centavos: d.precioCentavos } : {}),
    ...(d.cantidadMilesimas !== undefined ? { cantidad: d.cantidadMilesimas == null ? null : cantidadANumero(d.cantidadMilesimas) } : {}),
  };
}

export async function agregarArticulo(db: ClienteKasa, listaId: string, datos: DatosArticulo): Promise<Articulo> {
  const e = validarArticulo(datos.texto);
  if (e) throw new ErrorKasa(e);
  const { data, error } = await db.from("articulo_lista").insert({ lista_id: listaId, ...columnasArticulo(datos), texto: limpiarTexto(datos.texto) })
    .select(COLUMNAS_ARTICULO).single();
  if (error) fallar(error, "No se pudo agregar. Vuelve a intentarlo.");
  return aArticulo(data);
}

export async function editarArticulo(db: ClienteKasa, id: string, cambios: Partial<DatosArticulo>): Promise<Articulo> {
  if (cambios.texto !== undefined) {
    const e = validarArticulo(cambios.texto);
    if (e) throw new ErrorKasa(e);
  }
  const { data, error } = await db.from("articulo_lista").update(columnasArticulo(cambios)).eq("id", id)
    .select(COLUMNAS_ARTICULO).maybeSingle();
  if (error) fallar(error, "No se pudo guardar el cambio.");
  if (!data) throw new ErrorKasa("Este artículo ya no existe.");
  return aArticulo(data);
}

/** Marca o desmarca. Quién lo marcó lo pone la base (RF-20). */
export async function marcarArticulo(db: ClienteKasa, id: string, hecho: boolean): Promise<Articulo> {
  const { data, error } = await db.from("articulo_lista").update({ hecho }).eq("id", id).select(COLUMNAS_ARTICULO).maybeSingle();
  if (error) fallar(error, "No se pudo marcar. Vuelve a intentarlo.");
  if (!data) throw new ErrorKasa("Este artículo ya no existe.");
  return aArticulo(data);
}

export async function borrarArticulo(db: ClienteKasa, id: string): Promise<void> {
  const { error } = await db.from("articulo_lista").delete().eq("id", id);
  if (error) fallar(error, "No se pudo borrar. Vuelve a intentarlo.");
}

export interface Persona {
  nombre: string;
  color: ColorIntegrante | null;
}

/** Nombres y colores para mostrar quién agregó o marcó; incluye a quien ya salió (RN-15). */
export async function personasDeLaFamilia(db: ClienteKasa, familiaId: string): Promise<Map<string, Persona>> {
  const [integrantes, historico] = await Promise.all([
    listarIntegrantes(db, familiaId),
    db.from("integrante_historico").select("usuario_id, nombre").eq("familia_id", familiaId),
  ]);
  const personas = new Map<string, Persona>();
  for (const h of historico.data ?? []) personas.set(h.usuario_id, { nombre: h.nombre, color: null });
  for (const i of integrantes) personas.set(i.id, { nombre: i.nombre, color: i.color });
  return personas;
}

export type CambioLista =
  | { tabla: "articulo"; tipo: "INSERT" | "UPDATE"; articulo: Articulo }
  | { tabla: "articulo"; tipo: "DELETE"; id: string }
  | { tabla: "lista"; tipo: "UPDATE"; lista: Lista }
  | { tabla: "lista"; tipo: "DELETE"; id: string };

const sufijo = () => Math.random().toString(36).slice(2, 10);

/**
 * Cambios en vivo de una lista (RF-21). Realtime respeta RLS en altas y cambios; los
 * borrados llegan sin filtro y solo con el id, así que quien escucha los ignora si no
 * los tiene. `alConectar` corre al suscribirse (y al reconectar) para releer lo perdido.
 * Devuelve la función para dejar de escuchar.
 */
export function escucharLista(db: ClienteKasa, listaId: string, alCambiar: (c: CambioLista) => void, alConectar?: () => void): () => void {
  const canal = db.channel(`lista-${listaId}-${sufijo()}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "articulo_lista", filter: `lista_id=eq.${listaId}` },
      (p) => alCambiar({ tabla: "articulo", tipo: "INSERT", articulo: aArticulo(p.new as FilaArticulo) }))
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "articulo_lista", filter: `lista_id=eq.${listaId}` },
      (p) => alCambiar({ tabla: "articulo", tipo: "UPDATE", articulo: aArticulo(p.new as FilaArticulo) }))
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "articulo_lista" },
      (p) => { const id = (p.old as { id?: string }).id; if (id) alCambiar({ tabla: "articulo", tipo: "DELETE", id }); })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "lista", filter: `id=eq.${listaId}` },
      (p) => alCambiar({ tabla: "lista", tipo: "UPDATE", lista: aLista(p.new as FilaLista) }))
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "lista" },
      (p) => { const id = (p.old as { id?: string }).id; if (id === listaId) alCambiar({ tabla: "lista", tipo: "DELETE", id }); })
    .subscribe((estado) => { if (estado === "SUBSCRIBED") alConectar?.(); });
  return () => { void db.removeChannel(canal); };
}

/** Cualquier cambio en listas o artículos que pueda mover el resumen de Listas. */
export function escucharListas(db: ClienteKasa, alCambiar: () => void): () => void {
  const canal = db.channel(`listas-${sufijo()}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "lista" }, () => alCambiar())
    .on("postgres_changes", { event: "*", schema: "public", table: "articulo_lista" }, () => alCambiar())
    .subscribe();
  return () => { void db.removeChannel(canal); };
}
