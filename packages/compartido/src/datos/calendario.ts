/**
 * Acceso a datos del Calendario, para móvil y web. Quién ve cada evento lo decide la
 * base (RLS de `evento`); aquí solo se traduce y se explica en español.
 * Cada función lanza ErrorKasa con un mensaje claro.
 */
import type { ClienteKasa } from "../db";
import type { Visibilidad } from "../dominio/listas";
import type { ColorIntegrante } from "../tokens";
import { ErrorKasa } from "./familia";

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

/**
 * Los eventos que puedo ver (familiares y mis personales) y que tocan el rango,
 * también los que empezaron antes y aún no terminan. Los que se repiten cada año
 * llegan una vez, con su fecha original, si empezaron antes del fin del rango.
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
  return (data ?? []).map(aEvento);
}
