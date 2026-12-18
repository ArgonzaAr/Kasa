import Link from "next/link";
import { nombreTipoEvento, nombreVisibilidadNota, textoHorario } from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { coloresIntegrante, type ColorIntegrante } from "@kasa/compartido/tokens";
import c from "./calendario.module.css";

/** Color del integrante (RN-18); gris si ya no está en la familia. */
export const fondoDe = (color: ColorIntegrante | null) => (color ? coloresIntegrante[color].hex : "var(--kasa-secundario)");

/**
 * Un evento en la agenda, en el día elegido o en Inicio. El color siempre va con el nombre de la persona.
 * `paso`: ya terminó; se atenúa y lo dice en texto, no solo con el tono.
 */
export function FilaEvento({ evento, yo, personas, paso = false }: { evento: Evento; yo: string; personas: Map<string, Persona>; paso?: boolean }) {
  const quien = evento.duenioId === yo ? "Tú" : personas.get(evento.duenioId)?.nombre;
  const detalle = [
    textoHorario(evento),
    evento.tipo === "evento" ? null : nombreTipoEvento[evento.tipo],
    evento.visibilidad === "personal" ? nombreVisibilidadNota.personal : null,
    // En un cumpleaños automático el nombre ya está en el título.
    evento.esCumpleaniosAuto ? null : quien,
    paso ? "Ya pasó" : null,
  ].filter(Boolean).join(" · ");
  const contenido = (
    <>
      <span className={c.franja} style={{ background: fondoDe(evento.color) }} data-color={evento.color ?? "ninguno"} aria-hidden="true" />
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
