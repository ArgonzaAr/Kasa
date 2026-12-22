/**
 * Acceso a datos del Calendario, para móvil y web. Quién ve cada evento lo decide la
 * base (RLS de `evento`); aquí solo se traduce y se explica en español.
 * Cada función lanza ErrorKasa con un mensaje claro.
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa } from "../db";
import { fechaLocal } from "../dominio/calendario";
import type { Visibilidad } from "../dominio/listas";
import { puedeEditarNota } from "../dominio/notas";
import type { Rol } from "../dominio/roles";
import type { ColorIntegrante } from "../tokens";
import { ErrorKasa, listarIntegrantes, type Integrante } from "./familia";
import { nuevoId } from "./id";

export type TipoEvento = "evento" | "cita" | "cumpleanios";

/** Única repetición de esta versión: los cumpleaños, cada año (RN-14). */
export const REGLA_ANUAL = "FREQ=YEARLY";

export interface Evento {
  id: string;
  duenioId: string;
  /** Color del dueño (RN-18); null si ya no está en la familia o no tiene. */
  color: ColorIntegrante | null;
  visibilidad: Visibilidad;
  titulo: string;
  tipo: TipoEvento;
  /** ISO en UTC. En un evento de todo el día son las 12:00 UTC de su fecha, para que no cambie de día con la zona. */
  inicio: string;
  fin: string | null;
  todoElDia: boolean;
  reglaRepeticion: string | null;
  /** true = derivado de la fecha de nacimiento de un integrante; solo lectura. */
  esCumpleaniosAuto?: boolean;
}

/** De `desde` (incluido) a `hasta` (sin incluir). */
export interface RangoFechas {
  desde: Date;
  hasta: Date;
}

const COLUMNAS = "id, duenio_id, visibilidad, titulo, tipo, inicio, fin, todo_el_dia, regla_repeticion, duenio:duenio_id (color)";

interface FilaEvento {
  id: string;
  duenio_id: string;
  visibilidad: Visibilidad;
  titulo: string;
  tipo: TipoEvento;
  inicio: string;
  fin: string | null;
  todo_el_dia: boolean;
  regla_repeticion: string | null;
  duenio: { color: ColorIntegrante | null } | null;
}

const aEvento = (f: FilaEvento): Evento => ({
  id: f.id,
  duenioId: f.duenio_id,
  color: f.duenio?.color ?? null,
  visibilidad: f.visibilidad,
  titulo: f.titulo,
  tipo: f.tipo,
  inicio: f.inicio,
  fin: f.fin,
  todoElDia: f.todo_el_dia,
  reglaRepeticion: f.regla_repeticion,
});

/** Día del mes que toca ese año: el 29 de febrero cae en 28 si no es bisiesto. Mes de 0 a 11. */
const diaEnAnio = (anio: number, mes: number, dia: number): number =>
  mes === 1 && dia === 29 && new Date(Date.UTC(anio, 1, 29)).getUTCMonth() !== 1 ? 28 : dia;

/** La misma fecha en otro año. Todo el día se cuenta en UTC; con hora, en la zona del dispositivo para que conserve su hora. */
function enAnio(inicio: Date, anio: number, todoElDia: boolean): Date {
  const d = new Date(inicio);
  if (todoElDia) d.setUTCFullYear(anio, d.getUTCMonth(), diaEnAnio(anio, d.getUTCMonth(), d.getUTCDate()));
  else d.setFullYear(anio, d.getMonth(), diaEnAnio(anio, d.getMonth(), d.getDate()));
  return d;
}

/**
 * Las veces que un evento anual cae en el rango, nunca antes de su fecha original.
 * Todas llevan el id del evento: para una clave única, combina `id` e `inicio`.
 * Para editar hay que partir de la fila original, no de una repetición.
 */
export function repetirCadaAnio(evento: Evento, rango: RangoFechas): Evento[] {
  const original = new Date(evento.inicio);
  const duracion = evento.fin ? new Date(evento.fin).getTime() - original.getTime() : 0;
  const veces: Evento[] = [];
  // Un año de margen a cada lado: el rango puede cruzar fin de año y la zona horaria mover la fecha.
  const primero = Math.max(original.getUTCFullYear() - 1, rango.desde.getUTCFullYear() - 1);
  for (let anio = primero; anio <= rango.hasta.getUTCFullYear() + 1; anio++) {
    const inicio = enAnio(original, anio, evento.todoElDia);
    const fin = new Date(inicio.getTime() + duracion);
    if (inicio < original || inicio >= rango.hasta || (inicio < rango.desde && fin <= rango.desde)) continue;
    veces.push({ ...evento, inicio: inicio.toISOString(), fin: evento.fin ? fin.toISOString() : null });
  }
  return veces;
}

/**
 * Cumpleaños de los integrantes, sacados de su fecha de nacimiento. No existen en la
 * base: si la fecha cambia, el cumpleaños se mueve solo. Son de solo lectura.
 */
export function cumpleaniosDeIntegrantes(
  integrantes: readonly Pick<Integrante, "id" | "nombre" | "color" | "fechaNacimiento">[],
  rango: RangoFechas,
): Evento[] {
  return integrantes.flatMap((i) => i.fechaNacimiento ? repetirCadaAnio({
    id: `cumpleanios-${i.id}`,
    duenioId: i.id,
    color: i.color,
    visibilidad: "familiar",
    titulo: `Cumpleaños de ${i.nombre}`,
    tipo: "cumpleanios",
    inicio: `${i.fechaNacimiento}T12:00:00.000Z`,
    fin: null,
    todoElDia: true,
    reglaRepeticion: REGLA_ANUAL,
    esCumpleaniosAuto: true,
  }, rango) : []);
}

const ordenar = (eventos: Evento[]): Evento[] =>
  eventos.sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime() || a.titulo.localeCompare(b.titulo, "es") || a.id.localeCompare(b.id));

/** Todo lo que muestra el calendario en el rango: eventos y cumpleaños de los integrantes, en orden. */
export async function leerCalendario(db: ClienteKasa, familiaId: string, rango: RangoFechas): Promise<Evento[]> {
  const [eventos, integrantes] = await Promise.all([leerEventos(db, rango), listarIntegrantes(db, familiaId)]);
  return ordenar([...eventos, ...cumpleaniosDeIntegrantes(integrantes, rango)]);
}

/**
 * Los eventos que puedo ver (familiares y mis personales) y que tocan el rango,
 * también los que empezaron antes y aún no terminan. Los anuales llegan ya puestos
 * en el año que toca.
 */
export async function leerEventos(db: ClienteKasa, rango: RangoFechas): Promise<Evento[]> {
  const desde = rango.desde.toISOString();
  const { data, error } = await db
    .from("evento")
    .select(COLUMNAS)
    .lt("inicio", rango.hasta.toISOString())
    .or(`inicio.gte."${desde}",fin.gt."${desde}",regla_repeticion.eq."${REGLA_ANUAL}"`)
    .order("inicio", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new ErrorKasa("No pudimos cargar el calendario.", error.code);
  return ordenar((data ?? []).map(aEvento).flatMap((e) => (e.reglaRepeticion === REGLA_ANUAL ? repetirCadaAnio(e, rango) : [e])));
}

/** Un evento con su fecha original (sin repetirlo), o null si no existe o no lo puedo ver. */
export async function obtenerEvento(db: ClienteKasa, id: string): Promise<Evento | null> {
  const { data, error } = await db.from("evento").select(COLUMNAS).eq("id", id).maybeSingle();
  if (error) {
    // Un id mal formado (22P02) es lo mismo que un evento que no existe.
    if (error.code === "22P02") return null;
    throw new ErrorKasa("No pudimos abrir el evento.", error.code);
  }
  return data ? aEvento(data) : null;
}

// Escritura ----------------------------------------------------------------------

export const LARGO_TITULO_EVENTO = 120;

/** Cuánto antes avisar. Aquí solo se guarda la preferencia; el envío es de la spec 05. */
export const ANTICIPACIONES = ["ninguno", "al_momento", "10min", "1hora", "1dia"] as const;
export type Anticipacion = (typeof ANTICIPACIONES)[number];

/** Igual a como Postgres escribe el `interval`, para poder leerlo de vuelta. */
const INTERVALO: Record<Exclude<Anticipacion, "ninguno">, string> = {
  al_momento: "00:00:00",
  "10min": "00:10:00",
  "1hora": "01:00:00",
  "1dia": "1 day",
};

/** Un evento de todo el día no tiene hora: su aviso se cuenta desde las 9:00 del dispositivo. */
const HORA_AVISO_TODO_EL_DIA = 9;

/** Lo que se escribe en el formulario. Las fechas van en la zona del dispositivo; si es todo el día, la hora se ignora. */
export interface BorradorEvento {
  titulo: string;
  tipo: TipoEvento;
  inicio: Date;
  /** En un evento de todo el día, el último día (incluido). */
  fin: Date | null;
  todoElDia: boolean;
  visibilidad: Visibilidad;
  anticipacion: Anticipacion;
}

const mediodiaUtc = (local: Date): Date => new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate(), 12));

export const borradorDeEvento = (e: Evento, anticipacion: Anticipacion): BorradorEvento => ({
  titulo: e.titulo,
  tipo: e.tipo,
  inicio: fechaLocal(e.inicio, e.todoElDia),
  fin: e.fin ? fechaLocal(e.fin, e.todoElDia) : null,
  todoElDia: e.todoElDia,
  visibilidad: e.visibilidad,
  anticipacion,
});

const limpiarTitulo = (t: string) => t.trim().replace(/\s+/g, " ");
const fechaValida = (d: Date) => !Number.isNaN(d.getTime());

/** Mensaje en español si el evento no se puede guardar; null si está bien. */
export function validarEvento(b: BorradorEvento): string | null {
  const titulo = limpiarTitulo(b.titulo);
  if (!titulo) return "Escribe un título.";
  if (titulo.length > LARGO_TITULO_EVENTO) return `El título puede tener hasta ${LARGO_TITULO_EVENTO} caracteres.`;
  if (!fechaValida(b.inicio)) return "Elige cuándo empieza.";
  if (b.fin) {
    if (!fechaValida(b.fin)) return "Elige cuándo termina.";
    const [inicio, fin] = b.todoElDia ? [mediodiaUtc(b.inicio), mediodiaUtc(b.fin)] : [b.inicio, b.fin];
    if (fin < inicio) return "El fin no puede ser antes del inicio.";
  }
  return null;
}

/**
 * Cuándo tocaría avisar. En un evento anual, el próximo aviso que aún no pasa
 * (volver a programarlo cada año es de la spec 05).
 */
export function calcularAviso(
  e: Pick<Evento, "inicio" | "todoElDia" | "reglaRepeticion">,
  anticipacion: Exclude<Anticipacion, "ninguno">,
  ahora: Date = new Date(),
): Date {
  const avisoDe = (inicio: Date): Date => {
    const aviso = fechaLocal(inicio.toISOString(), e.todoElDia);
    if (e.todoElDia) aviso.setHours(HORA_AVISO_TODO_EL_DIA);
    if (anticipacion === "1dia") aviso.setDate(aviso.getDate() - 1);
    else if (anticipacion === "1hora") aviso.setTime(aviso.getTime() - 3_600_000);
    else if (anticipacion === "10min") aviso.setTime(aviso.getTime() - 600_000);
    return aviso;
  };
  const original = new Date(e.inicio);
  let aviso = avisoDe(original);
  if (e.reglaRepeticion !== REGLA_ANUAL) return aviso;
  for (let anio = Math.max(original.getFullYear(), ahora.getFullYear() - 1); aviso <= ahora; anio++) {
    const inicio = enAnio(original, anio, e.todoElDia);
    if (inicio >= original) aviso = avisoDe(inicio);
  }
  return aviso;
}

/** Edita o borra su dueño; uno familiar, también un adulto. Un Menor solo los suyos. Un cumpleaños automático, nadie. */
export const puedeEditarEvento = (
  e: Pick<Evento, "duenioId" | "visibilidad" | "esCumpleaniosAuto">, yo: string | null | undefined, rol: Rol | null | undefined,
): boolean => !e.esCumpleaniosAuto && puedeEditarNota(e, yo, rol);

function fallar(error: { message: string; code?: string }, porDefecto: string): never {
  if (error.code === "42501") {
    throw new ErrorKasa(/dueño/i.test(error.message) ? error.message : "No tienes permiso para cambiar este evento.", error.code);
  }
  throw new ErrorKasa(porDefecto, error.code);
}

function revisarEditable(e: Pick<Evento, "esCumpleaniosAuto">): void {
  if (e.esCumpleaniosAuto) throw new ErrorKasa("Este cumpleaños sale del perfil de la persona. Para moverlo, hay que cambiar ahí su fecha de nacimiento.");
}

function filaDesdeBorrador(b: BorradorEvento) {
  const inicio = b.todoElDia ? mediodiaUtc(b.inicio) : b.inicio;
  const fin = b.fin && b.todoElDia ? mediodiaUtc(b.fin) : b.fin;
  return {
    titulo: limpiarTitulo(b.titulo),
    tipo: b.tipo,
    inicio: inicio.toISOString(),
    fin: fin ? fin.toISOString() : null,
    todo_el_dia: b.todoElDia,
    // Un cumpleaños se repite cada año (RN-14); lo demás, una sola vez.
    regla_repeticion: b.tipo === "cumpleanios" ? REGLA_ANUAL : null,
  };
}

/** Mi preferencia de aviso para un evento. */
export async function leerAnticipacion(db: ClienteKasa, usuarioId: string, eventoId: string): Promise<Anticipacion> {
  const { data, error } = await db.from("recordatorio").select("anticipacion").eq("evento_id", eventoId).eq("usuario_id", usuarioId).limit(1);
  if (error) throw new ErrorKasa("No pudimos cargar el recordatorio.", error.code);
  const intervalo = data?.[0]?.anticipacion;
  return ANTICIPACIONES.find((a) => a !== "ninguno" && INTERVALO[a] === intervalo) ?? "ninguno";
}

/** El evento ya quedó guardado aunque `recordatorioGuardado` sea false: avisa, pero no lo vuelvas a crear. */
export interface EventoGuardado {
  evento: Evento;
  recordatorioGuardado: boolean;
}

/**
 * Crea o edita el evento y guarda, cambia o quita mi aviso, en un solo viaje a la base
 * (RPC guardar_evento, SPEC 06). El momento del aviso lo calcula la base: con hora, el
 * inicio menos la antelación; todo el día, las 9:00 de la familia menos la antelación.
 */
async function guardar(db: ClienteKasa, id: string, familiaId: string, borrador: BorradorEvento, visibilidad: Visibilidad): Promise<EventoGuardado> {
  const f = filaDesdeBorrador(borrador);
  const { data, error } = await db.rpc("guardar_evento", {
    p_id: id,
    p_familia: familiaId,
    p_titulo: f.titulo,
    p_tipo: f.tipo,
    p_inicio: f.inicio,
    p_fin: f.fin as string,
    p_todo_el_dia: f.todo_el_dia,
    p_regla: f.regla_repeticion as string,
    p_visibilidad: visibilidad,
    p_anticipacion: (borrador.anticipacion === "ninguno" ? null : INTERVALO[borrador.anticipacion]) as string,
  });
  if (error) {
    if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
    fallar(error, "No se pudo guardar el evento. Vuelve a intentarlo.");
  }
  return { evento: aEvento(data as unknown as FilaEvento), recordatorioGuardado: true };
}

export async function crearEvento(db: ClienteKasa, datos: { usuarioId: string; familiaId: string; borrador: BorradorEvento }): Promise<EventoGuardado> {
  const { familiaId, borrador } = datos;
  const problema = validarEvento(borrador);
  if (problema) throw new ErrorKasa(problema);
  // Lo Personal no lleva familia: así sigue a su dueño (RN-15). La base lo pone en null.
  return guardar(db, nuevoId(), familiaId, borrador, borrador.visibilidad);
}

/** Guarda los cambios y mi aviso. Solo el dueño cambia Familiar o Personal (lo revisa la base). Si alguien lo borró, guardar lo crea de nuevo. */
export async function editarEvento(
  db: ClienteKasa, original: Evento, datos: { usuarioId: string; familiaId: string; borrador: BorradorEvento },
): Promise<EventoGuardado> {
  revisarEditable(original);
  const { familiaId, borrador } = datos;
  const problema = validarEvento(borrador);
  if (problema) throw new ErrorKasa(problema);
  return guardar(db, original.id, familiaId, borrador, borrador.visibilidad);
}

/** Borra el evento; la base quita en cascada sus recordatorios. */
export async function borrarEvento(db: ClienteKasa, evento: Pick<Evento, "id" | "esCumpleaniosAuto">): Promise<void> {
  revisarEditable(evento);
  const { data, error } = await db.from("evento").delete().eq("id", evento.id).select("id");
  if (error) fallar(error, "No se pudo borrar el evento. Vuelve a intentarlo.");
  if (!data?.length) throw new ErrorKasa("No se pudo borrar: el evento ya no existe o no lo puedes borrar.", "sin_fila");
}

// En vivo ------------------------------------------------------------------------

/** Solo el id: Realtime no trae el color del dueño ni repite los anuales, así que la pantalla vuelve a leer. */
export type CambioEvento = { tipo: "guardado"; id: string } | { tipo: "borrado"; id: string };

export interface OpcionesEscucharEventos {
  /** Altas y cambios llegan filtrados por RLS; un borrado llega de cualquiera, así que ignora los que no tengas. */
  alCambiar: (cambio: CambioEvento) => void;
  /** Al conectarse o reconectarse: vuelve a leer para no perder lo que pasó sin conexión. */
  alConectar?: () => void;
  /** Si el canal falla; Supabase reintenta solo. */
  alFallar?: () => void;
}

/** Escucha en vivo los eventos. Devuelve la función para dejar de escuchar. */
export function escucharEventos(db: ClienteKasa, o: OpcionesEscucharEventos): () => void {
  const canal = db.channel(`eventos-${Math.random().toString(36).slice(2, 10)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "evento" }, (p) => {
      const borrado = p.eventType === "DELETE";
      const id = ((borrado ? p.old : p.new) as { id?: string }).id;
      if (id) o.alCambiar({ tipo: borrado ? "borrado" : "guardado", id });
    })
    .subscribe((estado) => {
      if (estado === "SUBSCRIBED") o.alConectar?.();
      else if (estado === "CHANNEL_ERROR" || estado === "TIMED_OUT") o.alFallar?.();
    });
  return () => { void db.removeChannel(canal); };
}

/**
 * Quién va a un evento (SPEC 15): deja exactamente a esas personas en `evento_participante`.
 * Lo puede hacer quien creó el evento o un adulto en uno familiar (RLS).
 */
export async function ponerParticipantes(db: ClienteKasa, eventoId: string, usuarios: readonly string[]): Promise<void> {
  const { error: errorQuitar } = await db.from("evento_participante").delete().eq("evento_id", eventoId)
    .not("usuario_id", "in", `(${usuarios.join(",") || "00000000-0000-0000-0000-000000000000"})`);
  if (errorQuitar) fallar(errorQuitar, "No se pudo guardar quién va.");
  if (usuarios.length === 0) return;
  const { error } = await db.from("evento_participante").upsert(usuarios.map((u) => ({ evento_id: eventoId, usuario_id: u })), { onConflict: "evento_id,usuario_id", ignoreDuplicates: true });
  if (error) fallar(error, "No se pudo guardar quién va.");
}

/** Quién va a cada evento (SPEC 16): evento → personas. Los cumpleaños automáticos no tienen. */
export async function listarParticipantes(db: ClienteKasa, eventoIds: readonly string[]): Promise<Map<string, string[]>> {
  const ids = [...new Set(eventoIds.filter((id) => /^[0-9a-f-]{36}$/.test(id)))];
  const mapa = new Map<string, string[]>();
  if (ids.length === 0) return mapa;
  const { data, error } = await db.from("evento_participante").select("evento_id, usuario_id").in("evento_id", ids);
  if (error) fallar(error, "No pudimos cargar quién va.");
  for (const f of data ?? []) mapa.set(f.evento_id, [...(mapa.get(f.evento_id) ?? []), f.usuario_id]);
  return mapa;
}
