import { dinero, formatear } from "@kasa/compartido/dinero";
import { barraDeCategorias, sumarGastos, totalesPorCategoria, type Categoria, type Gasto } from "@kasa/compartido/dominio";
import { Icono } from "@/componentes/Icono";
import f from "./finanzas.module.css";

/** Tonos de los tramos, de la categoría de más gasto a "Otras". Siempre van con su nombre en la leyenda. */
const TONOS = ["var(--kasa-tinta)", "var(--kasa-marca)", "var(--kasa-azul-medio)", "var(--kasa-secundario)", "var(--kasa-borde)"];

/**
 * La cifra grande del mes (SPEC 20): la suma de los gastos que se ven y, para los adultos, una
 * barra con un tramo por categoría y su leyenda. La barra repite lo que ya dice la leyenda.
 */
export function ResumenMes({ etiqueta, gastos, categorias, conCategorias }:
  { etiqueta: string; gastos: Gasto[]; categorias: Categoria[]; conCategorias: boolean }) {
  const total = sumarGastos(gastos);
  const tramos = conCategorias ? barraDeCategorias(totalesPorCategoria(gastos, categorias)) : [];
  return (
    <section className={f.resumen} aria-label={etiqueta}>
      <div className={f.resumenCifra}>
        <p className={f.etiquetaTotal}>{etiqueta}</p>
        <p className={f.total}>{formatear(dinero(total))}</p>
        <p className={f.resumenDetalle}>{gastos.length === 1 ? "1 gasto" : `${gastos.length} gastos`}</p>
      </div>
      {tramos.length ? (
        <div className={f.resumenBarra}>
          <div className={f.barraApilada} aria-hidden="true">
            {tramos.map((t, i) => <span key={t.id} style={{ width: `${t.porcentaje}%`, background: TONOS[i] }} />)}
          </div>
          <ul className={f.leyenda} aria-label="Por categoría">
            {tramos.map((t, i) => (
              <li key={t.id}>
                <span className={f.muestra} style={{ background: TONOS[i] }} aria-hidden="true" />
                <span className={f.barraNombre}><Icono nombre={t.icono} tamano={18} />{t.nombre}</span>
                <span className={f.monto}>{formatear(dinero(t.centavos))}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
