/**
 * Acceso a datos del Calendario, para móvil y web. Quién ve cada evento lo decide la
 * base (RLS de `evento`); aquí solo se traduce y se explica en español.
 * Cada función lanza ErrorKasa con un mensaje claro.
 */
import type { ClienteKasa } from "../db";
import type { Visibilidad } from "../dominio/listas";
import type { ColorIntegrante } from "../tokens";
import { ErrorKasa, listarIntegrantes, type Integrante } from "./familia";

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
