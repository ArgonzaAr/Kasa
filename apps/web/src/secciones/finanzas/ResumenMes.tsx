import { dinero, formatear } from "@kasa/compartido/dinero";
import { sumarGastos, totalesPorCategoria, type Categoria, type Gasto } from "@kasa/compartido/dominio";
import { Icono } from "@/componentes/Icono";
import f from "./finanzas.module.css";

/** La suma de los gastos que se ven y, para los adultos, cuánto se fue en cada categoría. La barra repite lo que ya dice el texto. */
export function ResumenMes({ etiqueta, gastos, categorias, conCategorias }:
  { etiqueta: string; gastos: Gasto[]; categorias: Categoria[]; conCategorias: boolean }) {
  const total = sumarGastos(gastos);
  return (
    <section className={f.resumen} aria-label={etiqueta}>
      <p className={f.etiquetaTotal}>{etiqueta}</p>
      <p className={f.total}>{formatear(dinero(total))}</p>
      {conCategorias && gastos.length ? (
        <ul className={f.barras} aria-label="Por categoría">
          {totalesPorCategoria(gastos, categorias).map((c) => (
            <li key={c.id}>
              <span className={f.barraTexto}>
                <span className={f.barraNombre}><Icono nombre={c.icono} tamano={20} />{c.nombre}</span>
                <span className={f.monto}>{formatear(dinero(c.centavos))}</span>
              </span>
              <span className={f.barra} aria-hidden="true"><span style={{ width: `${(c.centavos / total) * 100}%` }} /></span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
