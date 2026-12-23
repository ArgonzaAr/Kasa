import { dinero, formatear } from "@kasa/compartido/dinero";
import { avanceDelMes, resumirPersonal, textoDiferencia, type MovimientoPersonal } from "@kasa/compartido/dominio";
import p from "./personales.module.css";

/**
 * Mío del mes (RF-43, SPEC 20): lo que te queda en grande, la frase de siempre (la diferencia
 * con palabras, no con color) y cuánto de lo que entró ya se gastó.
 */
export function ResumenPersonal({ movimientos }: { movimientos: MovimientoPersonal[] }) {
  const r = resumirPersonal(movimientos);
  const avance = avanceDelMes(r);
  const ingresos = formatear(dinero(r.ingresosCentavos));
  const gastos = formatear(dinero(r.gastosCentavos));
  return (
    <section className={p.resumen} aria-label="Resumen del mes">
      <div className={p.resumenCifra}>
        <p className={p.soloTu}>Solo tú ves esta parte</p>
        <p className={p.etiqueta}>{r.diferenciaCentavos >= 0 ? "Te queda este mes" : "Gastaste de más este mes"}</p>
        <p className={p.cifra}>{formatear(dinero(Math.abs(r.diferenciaCentavos)))}</p>
        <p className={p.diferencia}>{textoDiferencia(r.diferenciaCentavos)}</p>
      </div>
      <div className={p.resumenBarra}>
        {avance !== null ? (
          <div className={p.avance} role="img" aria-label={`Llevas gastado el ${Math.round(avance)} % de lo que entró`}>
            <span style={{ width: `${avance}%` }} />
          </div>
        ) : null}
        <p className={p.avanceTexto}>
          {avance !== null ? <><b>{gastos}</b> gastado de <b>{ingresos}</b> que entró</> : <><b>{gastos}</b> gastado; todavía no entra nada este mes.</>}
        </p>
      </div>
    </section>
  );
}
