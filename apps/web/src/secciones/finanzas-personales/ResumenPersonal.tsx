import { dinero, formatear } from "@kasa/compartido/dinero";
import { resumirPersonal, textoDiferencia, type MovimientoPersonal } from "@kasa/compartido/dominio";
import p from "./personales.module.css";

/** Ingresos, gastos y diferencia del mes (RF-43). La diferencia va con palabras, no con color. */
export function ResumenPersonal({ movimientos }: { movimientos: MovimientoPersonal[] }) {
  const r = resumirPersonal(movimientos);
  return (
    <section className={p.resumen} aria-label="Resumen del mes">
      <p className={p.diferencia}>{textoDiferencia(r.diferenciaCentavos)}</p>
      <dl className={p.totales}>
        <div><dt>Ingresos</dt><dd>{formatear(dinero(r.ingresosCentavos))}</dd></div>
        <div><dt>Gastos</dt><dd>{formatear(dinero(r.gastosCentavos))}</dd></div>
      </dl>
    </section>
  );
}
