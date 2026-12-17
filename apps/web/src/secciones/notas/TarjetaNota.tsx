import Link from "next/link";
import { haceCuanto, nombreVisibilidadNota, progresoCasillas, resumenNota, tituloVisible, type Nota } from "@kasa/compartido/dominio";
import n from "./notas.module.css";

/** Familiar o Personal, siempre a la vista (principio de UX del plan), y si está fijada. */
export function Etiquetas({ nota }: { nota: Nota }) {
  return (
    <>
      <span className={nota.visibilidad === "personal" ? n.chipPersonal : n.chip}>{nombreVisibilidadNota[nota.visibilidad]}</span>
      {nota.fijada ? <span className={n.chip}>Fijada</span> : null}
    </>
  );
}

/** Quién la escribió y cuándo se editó por última vez. */
export function autoria(nota: Nota, yo: string | undefined, nombres: Map<string, string>): string {
  const quien = nota.duenioId === yo ? "Tú" : nombres.get(nota.duenioId);
  const cuando = haceCuanto(nota.actualizadoEn);
  return quien ? `${quien}, ${cuando}` : cuando;
}

export function TarjetaNota({ nota, yo, nombres }: { nota: Nota; yo: string | undefined; nombres: Map<string, string> }) {
  const progreso = progresoCasillas(nota.contenido);
  const resumen = resumenNota(nota.contenido);
  return (
    <li>
      <Link className={n.tarjeta} href={`/notas/${nota.id}`}>
        <h3 className={n.tarjetaTitulo}>{tituloVisible(nota)}</h3>
        {resumen ? <p className={n.tarjetaResumen}>{resumen}</p> : <span className={n.tarjetaResumen} />}
        <span className={n.meta}>
          <Etiquetas nota={nota} />
          {progreso ? <span>{progreso}</span> : null}
          <span>{autoria(nota, yo, nombres)}</span>
        </span>
      </Link>
    </li>
  );
}
