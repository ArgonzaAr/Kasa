/**
 * Cómo se muestran y se escriben las fechas del Calendario, igual en móvil y web.
 * Los días se cuentan en la zona del dispositivo; la semana empieza en lunes, como el prototipo (SPEC 17).
 */
import type { Anticipacion, BorradorEvento, Evento, TipoEvento } from "../datos/calendario";
import type { Visibilidad } from "./listas";

export const nombreTipoEvento: Record<TipoEvento, string> = { evento: "Evento", cita: "Cita", cumpleanios: "Cumpleaños" };

export const nombreAnticipacion: Record<Anticipacion, string> = {
  ninguno: "Ninguno",
  al_momento: "Al momento",
  "10min": "10 minutos antes",
  "1hora": "1 hora antes",
  "1dia": "1 día antes",
};

export const ayudaVisibilidadEvento: Record<Visibilidad, string> = {
  familiar: "Lo ve toda la familia.",
  personal: "Solo lo ves tú. Nadie más, ni quien administra la familia.",
};

/** Inicial de cada día, de lunes a domingo, para el encabezado del mes. */
export const INICIALES_SEMANA = ["L", "M", "M", "J", "V", "S", "D"] as const;

/** Fecha para mostrar en el dispositivo: la de un evento de todo el día es siempre la misma, en cualquier zona. */
export function fechaLocal(iso: string, todoElDia: boolean): Date {
  const d = new Date(iso);
  return todoElDia ? new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : d;
}

const dos = (n: number) => String(n).padStart(2, "0");

/** "2026-12-24" en la zona del dispositivo: identifica un día y sirve para un campo de fecha. */
export const claveDia = (d: Date): string => `${String(d.getFullYear()).padStart(4, "0")}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** Las 0:00 del día que está a `n` días de `d`. */
export const sumarDias = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Semanas completas que cubren el mes, de lunes a domingo. */
export function diasDelMes(mes: Date): Date[] {
  const primero = new Date(mes.getFullYear(), mes.getMonth(), 1);
  const largo = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const antes = (primero.getDay() + 6) % 7;
  const semanas = Math.ceil((antes + largo) / 7);
  return Array.from({ length: semanas * 7 }, (_, i) => sumarDias(primero, i - antes));
}

/** Primer y último día que toca un evento. Si termina justo a las 0:00, ese día ya no cuenta. */
function diasQueToca(e: Evento): [Date, Date] {
  const inicio = fechaLocal(e.inicio, e.todoElDia);
  const primero = sumarDias(inicio, 0);
  if (!e.fin) return [primero, primero];
  const fin = fechaLocal(e.fin, e.todoElDia);
  const ultimo = sumarDias(e.todoElDia || fin <= inicio ? fin : new Date(fin.getTime() - 1), 0);
  return [primero, ultimo];
}

/** Eventos de cada día del rango (por `claveDia`), en orden de fecha; en cada día, primero los de todo el día. */
export function eventosPorDia(eventos: readonly Evento[], rango: { desde: Date; hasta: Date }): Map<string, Evento[]> {
  const orden = [...eventos].sort((a, b) => Number(b.todoElDia) - Number(a.todoElDia) || new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  const dias = new Map<string, Evento[]>();
  for (const e of orden) {
    const [primero, ultimo] = diasQueToca(e);
    for (let d = primero < rango.desde ? sumarDias(rango.desde, 0) : primero; d <= ultimo && d < rango.hasta; d = sumarDias(d, 1)) {
      const clave = claveDia(d);
      dias.set(clave, [...(dias.get(clave) ?? []), e]);
    }
  }
  return new Map([...dias].sort(([a], [b]) => a.localeCompare(b)));
}

/** "8:00 p.m." */
export const textoHora = (d: Date): string => d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
const diaCorto = (d: Date) => d.toLocaleDateString("es-MX", { day: "numeric", month: "short" });

export const textoMes = (d: Date): string => d.toLocaleDateString("es-MX", { month: "long", year: "numeric" });
/** "jueves, 24 de diciembre", con el año si no es el actual. */
export const textoDia = (d: Date, hoy: Date): string => d.toLocaleDateString("es-MX", {
  weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() !== hoy.getFullYear() ? { year: "numeric" } : {}),
});

/** "Todo el día", "8:00 p.m." o "8:00 p.m. a 10:00 p.m."; si dura varios días, con sus fechas. */
export function textoHorario(e: Evento): string {
  const inicio = fechaLocal(e.inicio, e.todoElDia);
  const fin = e.fin ? fechaLocal(e.fin, e.todoElDia) : null;
  const variosDias = fin && claveDia(inicio) !== claveDia(fin);
  if (e.todoElDia) return variosDias ? `Todo el día, del ${diaCorto(inicio)} al ${diaCorto(fin)}` : "Todo el día";
  if (!fin || fin.getTime() === inicio.getTime()) return textoHora(inicio);
  return variosDias ? `${diaCorto(inicio)}, ${textoHora(inicio)} a ${diaCorto(fin)}, ${textoHora(fin)}` : `${textoHora(inicio)} a ${textoHora(fin)}`;
}

/** Día del evento para su página. Uno anual no dice el año: "15 de diciembre, cada año". */
export function textoFechaEvento(e: Evento, hoy: Date): string {
  const inicio = fechaLocal(e.inicio, e.todoElDia);
  return e.reglaRepeticion ? `${inicio.toLocaleDateString("es-MX", { day: "numeric", month: "long" })}, cada año` : textoDia(inicio, hoy);
}

// Formulario ---------------------------------------------------------------------

/** El formulario tal como se escribe: fechas "2026-12-24" y horas "20:00"; vacío si no se ha puesto. */
export interface CamposEvento {
  titulo: string;
  tipo: TipoEvento;
  todoElDia: boolean;
  fechaInicio: string;
  horaInicio: string;
  fechaFin: string;
  horaFin: string;
  visibilidad: Visibilidad;
  anticipacion: Anticipacion;
}

/** "20:05" en la zona del dispositivo. */
export const claveHora = (d: Date): string => `${dos(d.getHours())}:${dos(d.getMinutes())}`;

/** Evento nuevo: hoy, a la siguiente hora en punto. */
export function camposNuevos(ahora: Date): CamposEvento {
  const inicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), ahora.getHours() + 1);
  return {
    titulo: "", tipo: "evento", todoElDia: false, fechaInicio: claveDia(inicio), horaInicio: claveHora(inicio),
    fechaFin: "", horaFin: "", visibilidad: "familiar", anticipacion: "ninguno",
  };
}

export const camposDeBorrador = (b: BorradorEvento): CamposEvento => ({
  titulo: b.titulo,
  tipo: b.tipo,
  todoElDia: b.todoElDia,
  fechaInicio: claveDia(b.inicio),
  horaInicio: b.todoElDia ? "" : claveHora(b.inicio),
  fechaFin: b.fin ? claveDia(b.fin) : "",
  horaFin: b.fin && !b.todoElDia ? claveHora(b.fin) : "",
  visibilidad: b.visibilidad,
  anticipacion: b.anticipacion,
});

const FECHA_INVALIDA = () => new Date(NaN);

/** Fecha y hora escritas, en la zona del dispositivo. Inválida si no existen (por ejemplo, 31 de febrero). */
export function leerFecha(fecha: string, horaEscrita: string): Date {
  const f = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(fecha.trim());
  const h = /^(\d{1,2}):(\d{2})$/.exec(horaEscrita.trim());
  if (!f || !h || Number(f[1]) < 1900 || Number(h[1]) > 23 || Number(h[2]) > 59) return FECHA_INVALIDA();
  const d = new Date(Number(f[1]), Number(f[2]) - 1, Number(f[3]), Number(h[1]), Number(h[2]));
  return d.getMonth() === Number(f[2]) - 1 && d.getDate() === Number(f[3]) ? d : FECHA_INVALIDA();
}

/** Pasa lo escrito a un borrador; una fecha incompleta queda inválida y la explica `validarEvento`. */
export function borradorDeCampos(c: CamposEvento): BorradorEvento {
  const hayFin = c.fechaFin.trim() !== "" || (!c.todoElDia && c.horaFin.trim() !== "");
  return {
    titulo: c.titulo,
    tipo: c.tipo,
    todoElDia: c.todoElDia,
    inicio: leerFecha(c.fechaInicio, c.todoElDia ? "00:00" : c.horaInicio),
    // Con solo la hora de fin, termina el mismo día que empieza.
    fin: hayFin ? leerFecha(c.fechaFin.trim() || c.fechaInicio, c.todoElDia ? "00:00" : c.horaFin) : null,
    visibilidad: c.visibilidad,
    anticipacion: c.anticipacion,
  };
}

/** Un punto del mes (SPEC 17): uno por integrante con algo ese día, en su color. */
export interface PuntoDelDia {
  duenioId: string;
  color: Evento["color"];
}

/** Los integrantes con algo ese día, en el orden en que aparecen sus eventos; uno por persona. */
export function puntosDelDia(eventos: readonly Evento[]): PuntoDelDia[] {
  const vistos = new Map<string, PuntoDelDia>();
  for (const e of eventos) if (!vistos.has(e.duenioId)) vistos.set(e.duenioId, { duenioId: e.duenioId, color: e.color });
  return [...vistos.values()];
}

/** Hora de la fila del día: "19:00", o "Día" si es de todo el día. */
export const horaDeFila = (e: Evento): string => (e.todoElDia ? "Día" : claveHora(fechaLocal(e.inicio, false)));
