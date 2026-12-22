import Link from "next/link";
import {
  estadoEfectivo, horaDeFila, montoPorPagar, nombreTipoEvento, nombreVisibilidadNota, textoHorario, textoVencimiento, type CuentaPorPagar,
} from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { coloresIntegrante, type ColorIntegrante } from "@kasa/compartido/tokens";
import c from "./calendario.module.css";

/** Color del integrante (RN-18); gris si ya no está en la familia. */
export const fondoDe = (color: ColorIntegrante | null) => (color ? coloresIntegrante[color].hex : "var(--kasa-secundario)");

/**
 * Un evento en la agenda, en el día elegido o en Inicio. El color siempre va con el nombre de la persona.
 * `paso`: ya terminó; se atenúa y lo dice en texto, no solo con el tono.
 * `conHora`: la hora va en su columna, como en el prototipo (SPEC 17); el detalle solo la repite si es un rango.
 */
export function FilaEvento({ evento, yo, personas, paso = false, conHora = false }:
  { evento: Evento; yo: string; personas: Map<string, Persona>; paso?: boolean; conHora?: boolean }) {
  const quien = evento.duenioId === yo ? "Tú" : personas.get(evento.duenioId)?.nombre;
  const detalle = [
    conHora && (!evento.fin || evento.fin === evento.inicio) ? null : textoHorario(evento),
    evento.tipo === "evento" ? null : nombreTipoEvento[evento.tipo],
    evento.visibilidad === "personal" ? nombreVisibilidadNota.personal : null,
    // En un cumpleaños automático el nombre ya está en el título.
    evento.esCumpleaniosAuto ? null : quien,
    paso ? "Ya pasó" : null,
  ].filter(Boolean).join(" · ");
  const contenido = (
    <>
      <span className={c.franja} style={{ background: fondoDe(evento.color) }} data-color={evento.color ?? "ninguno"} aria-hidden="true" />
      {conHora ? <span className={c.filaHora}>{horaDeFila(evento)}</span> : null}
      <span className={c.filaTexto}>
        <span className={c.filaTitulo}>{evento.titulo}</span>
        <span className={c.filaDetalle}>{detalle}</span>
      </span>
    </>
  );
  return (
    <li className={paso ? c.paso : undefined}>
      {evento.esCumpleaniosAuto ? <div className={c.fila}>{contenido}</div>
        : <Link className={c.filaEnlace} href={`/calendario/${evento.id}`}>{contenido}</Link>}
    </li>
  );
}

/** Una cuenta por pagar en el día de su fecha límite (SPEC 17): franja de aro, monto y vencimiento; abre la cuenta. */
export function FilaPago({ cuenta, hoy }: { cuenta: CuentaPorPagar; hoy: string }) {
  const vencida = estadoEfectivo(cuenta, hoy) === "vencida";
  return (
    <li>
      <Link className={c.filaEnlace} href={`/finanzas/por-pagar/${cuenta.id}`}>
        <span className={`${c.franja} ${c.franjaPago}`} aria-hidden="true" />
        <span className={c.filaHora}>Pago</span>
        <span className={c.filaTexto}>
          <span className={c.filaTitulo}>{cuenta.nombre}</span>
          <span className={c.filaDetalle}>{[montoPorPagar(cuenta), vencida ? "Vencida" : null, textoVencimiento(cuenta, hoy)].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
    </li>
  );
}
