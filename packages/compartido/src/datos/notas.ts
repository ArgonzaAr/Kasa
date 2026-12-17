/**
 * Acceso a datos de Notas, para móvil y web. Las reglas de quién ve y quién edita
 * viven en la base (RLS de `nota`); aquí solo se traduce y se explica en español.
 * Cada función lanza ErrorKasa con un mensaje claro.
 */
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import type { ClienteKasa, Database } from "../db";
import {
  leerContenido,
  limpiarBorrador,
  validarBorrador,
  type BorradorNota,
  type CambioNota,
  type Nota,
} from "../dominio/notas";
import { ErrorKasa } from "./familia";

type FilaNota = Database["public"]["Tables"]["nota"]["Row"];
type ErrorPg = { message: string; code?: string } | null;

const COLUMNAS = "id, familia_id, duenio_id, visibilidad, titulo, contenido, fijada, creado_en, actualizado_en";

export const notaDesdeFila = (f: FilaNota): Nota => ({
  id: f.id,
  familiaId: f.familia_id,
  duenioId: f.duenio_id,
  visibilidad: f.visibilidad,
  titulo: f.titulo,
  contenido: leerContenido(f.contenido),
  fijada: f.fijada,
  creadoEn: f.creado_en,
  actualizadoEn: f.actualizado_en,
});

function lanzar(error: ErrorPg, porDefecto: string): never {
  // 42501: la política o el disparador dijeron que no. 23514: la forma o el largo no valen.
  if (error?.code === "42501") {
    const propio = /dueño/i.test(error.message);
    throw new ErrorKasa(propio ? error.message : "No tienes permiso para hacer esto con esta nota.", error.code);
  }
  if (error?.code === "23514") throw new ErrorKasa("La nota es demasiado larga o tiene algo que no se puede guardar.", error.code);
  throw new ErrorKasa(porDefecto, error?.code);
}

/** Todas las notas que puedo ver: las familiares de mi familia y mis personales. */
export async function listarNotas(db: ClienteKasa): Promise<Nota[]> {
  const { data, error } = await db
    .from("nota")
    .select(COLUMNAS)
    .order("fijada", { ascending: false })
    .order("actualizado_en", { ascending: false });
  if (error) lanzar(error, "No pudimos cargar las notas.");
  return (data ?? []).map(notaDesdeFila);
}

/** Una nota, o null si no existe o ya no la puedo ver. */
export async function obtenerNota(db: ClienteKasa, id: string): Promise<Nota | null> {
  const { data, error } = await db.from("nota").select(COLUMNAS).eq("id", id).maybeSingle();
  if (error) {
    // Un id mal formado (22P02) es lo mismo que una nota que no existe.
    if (error.code === "22P02") return null;
    lanzar(error, "No pudimos abrir la nota.");
  }
  return data ? notaDesdeFila(data) : null;
}

const filaDesdeBorrador = (b: BorradorNota, familiaId: string) => ({
  titulo: b.titulo,
  contenido: b.contenido,
  fijada: b.fijada,
  visibilidad: b.visibilidad,
  // Lo Personal no lleva familia: así sigue a su dueño (RN-15).
  familia_id: b.visibilidad === "familiar" ? familiaId : null,
});

export async function crearNota(db: ClienteKasa, datos: { duenioId: string; familiaId: string; borrador: BorradorNota }): Promise<Nota> {
  const problema = validarBorrador(datos.borrador);
  if (problema) throw new ErrorKasa(problema);
  const { data, error } = await db
    .from("nota")
    .insert({ ...filaDesdeBorrador(limpiarBorrador(datos.borrador), datos.familiaId), duenio_id: datos.duenioId })
    .select(COLUMNAS)
    .single();
  if (error) lanzar(error, "No se pudo guardar la nota. Vuelve a intentarlo.");
  return notaDesdeFila(data);
}

/**
 * Guarda los cambios de una nota. Quien no es su dueño no cambia si es Familiar o
 * Personal (la base lo rechaza), así que esos campos solo se mandan si cambiaron.
 */
export async function actualizarNota(db: ClienteKasa, original: Nota, borrador: BorradorNota, familiaId: string): Promise<Nota> {
  const problema = validarBorrador(borrador);
  if (problema) throw new ErrorKasa(problema);
  const limpio = limpiarBorrador(borrador);
  const { familia_id, visibilidad, ...resto } = filaDesdeBorrador(limpio, familiaId);
  const cambios = limpio.visibilidad === original.visibilidad ? resto : { ...resto, visibilidad, familia_id };
  return guardar(db, original.id, cambios);
}

/** Fija o suelta una nota. */
export async function fijarNota(db: ClienteKasa, id: string, fijada: boolean): Promise<Nota> {
  return guardar(db, id, { fijada });
}

/** Marca o desmarca una casilla sobre la versión que se tiene; las demás casillas se quedan igual. */
export async function marcarCasilla(db: ClienteKasa, nota: Nota, casillaId: string, hecha: boolean): Promise<Nota> {
  if (nota.contenido.tipo !== "casillas") throw new ErrorKasa("Esta nota no tiene casillas.");
  const contenido = { tipo: "casillas" as const, casillas: nota.contenido.casillas.map((c) => (c.id === casillaId ? { ...c, hecha } : c)) };
  return guardar(db, nota.id, { contenido });
}

async function guardar(db: ClienteKasa, id: string, cambios: Database["public"]["Tables"]["nota"]["Update"]): Promise<Nota> {
  const { data, error } = await db.from("nota").update(cambios).eq("id", id).select(COLUMNAS).maybeSingle();
  if (error) lanzar(error, "No se pudo guardar la nota. Vuelve a intentarlo.");
  // Sin fila: la nota se borró, o la política no deja editarla (por ejemplo, un Menor con una nota ajena).
  if (!data) throw new ErrorKasa("No se pudo guardar: la nota ya no existe o no la puedes editar.", "sin_fila");
  return notaDesdeFila(data);
}

export async function borrarNota(db: ClienteKasa, id: string): Promise<void> {
  const { data, error } = await db.from("nota").delete().eq("id", id).select("id");
  if (error) lanzar(error, "No se pudo borrar la nota. Vuelve a intentarlo.");
  if (!data?.length) throw new ErrorKasa("No se pudo borrar: la nota ya no existe o no la puedes borrar.", "sin_fila");
}

export interface OpcionesSuscripcion {
  /** Cada nota nueva, editada o borrada que me toca ver (Realtime respeta RLS). */
  alCambiar: (cambio: CambioNota) => void;
  /** Al conectarse (o reconectarse): conviene volver a leer para no perder lo que pasó sin conexión. */
  alConectar?: () => void;
  /** Si el canal falla; Supabase reintenta solo. */
  alFallar?: () => void;
}

let canales = 0;

/**
 * Escucha en vivo las notas (especificación, sección 7: Realtime para notas). Devuelve
 * la función para dejar de escuchar. Un borrado llega solo con el id.
 */
export function suscribirNotas(db: ClienteKasa, o: OpcionesSuscripcion): () => void {
  const canal = db
    .channel(`notas-${++canales}-${Date.now().toString(36)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "nota" }, (p: RealtimePostgresChangesPayload<FilaNota>) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as Partial<FilaNota>).id;
        if (id) o.alCambiar({ tipo: "borrada", id });
      } else {
        o.alCambiar({ tipo: "guardada", nota: notaDesdeFila(p.new) });
      }
    })
    .subscribe((estado) => {
      if (estado === "SUBSCRIBED") o.alConectar?.();
      else if (estado === "CHANNEL_ERROR" || estado === "TIMED_OUT") o.alFallar?.();
    });
  return () => {
    void db.removeChannel(canal);
  };
}
