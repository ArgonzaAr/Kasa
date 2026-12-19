import { hayFiltros, opcionesFiltro, SIN_FILTROS, type Categoria, type FiltroGastos, type Gasto } from "@kasa/compartido/dominio";
import f from "./finanzas.module.css";

/** Chips para filtrar por categoría y por quién pagó. El activo lleva ✓ y `aria-pressed`, no solo color. */
function Chips({ etiqueta, opciones, valor, alCambiar }:
  { etiqueta: string; opciones: { id: string; nombre: string }[]; valor: string | null; alCambiar: (id: string | null) => void }) {
  if (!opciones.length) return null;
  return (
    <div role="group" aria-label={etiqueta} className={f.grupoChips}>
      <span className={f.etiquetaChips} aria-hidden="true">{etiqueta}</span>
      <div className={f.chips}>
        {opciones.map((o) => (
          <button key={o.id} type="button" className={f.chip} aria-pressed={o.id === valor} onClick={() => alCambiar(o.id === valor ? null : o.id)}>
            {o.id === valor ? <span aria-hidden="true">✓ </span> : null}{o.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

export function FiltrosGastos({ gastos, categorias, filtro, alCambiar, nombrar }: {
  gastos: Gasto[]; categorias: Categoria[]; filtro: FiltroGastos; alCambiar: (f: FiltroGastos) => void; nombrar: (id: string) => string;
}) {
  const opciones = opcionesFiltro({ gastos, categorias, filtro, nombrar });
  return (
    <div className={f.filtros}>
      <Chips etiqueta="Categoría" opciones={opciones.categorias} valor={filtro.categoriaId} alCambiar={(categoriaId) => alCambiar({ ...filtro, categoriaId })} />
      <Chips etiqueta="Quién pagó" opciones={opciones.pagaron} valor={filtro.pagoUsuarioId} alCambiar={(pagoUsuarioId) => alCambiar({ ...filtro, pagoUsuarioId })} />
      {hayFiltros(filtro) ? <button type="button" className={f.enlace} onClick={() => alCambiar(SIN_FILTROS)}>Quitar filtros</button> : null}
    </div>
  );
}
