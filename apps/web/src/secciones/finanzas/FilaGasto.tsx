import Link from "next/link";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { detalleGasto, iconoCategoria, nombreCategoria, textoDividido, type Categoria, type Gasto } from "@kasa/compartido/dominio";
import type { Persona } from "@kasa/compartido/datos";
import { Icono } from "@/componentes/Icono";
import f from "./finanzas.module.css";

/** Un gasto en la lista del mes: categoría, quién pagó, para quién, nota y monto. */
export function FilaGasto({ gasto, yo, categorias, personas }:
  { gasto: Gasto; yo: string; categorias: Categoria[]; personas: Map<string, Persona> }) {
  return (
    <li>
      <Link className={f.fila} href={`/finanzas/${gasto.id}`}>
        <span className={f.icono}><Icono nombre={iconoCategoria(categorias.find((c) => c.id === gasto.categoriaId)?.icono)} /></span>
        <span className={f.filaTexto}>
          <span className={f.filaTitulo}>{nombreCategoria(gasto.categoriaId, categorias)}</span>
          <span className={f.filaDetalle}>
            {[detalleGasto(gasto, yo, personas), (gasto.participantes ?? 0) > 1 ? textoDividido(gasto.participantes ?? 0) : null].filter(Boolean).join(". ")}
          </span>
        </span>
        <span className={f.monto}>{formatear(dinero(gasto.montoCentavos, gasto.moneda))}</span>
      </Link>
    </li>
  );
}
