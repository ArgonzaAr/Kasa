import Link from "next/link";
import { detalleMovimiento, iconoMovimiento, montoConSigno, nombreCategoriaPersonal, type MovimientoPersonal } from "@kasa/compartido/dominio";
import { Icono } from "@/componentes/Icono";
import p from "../finanzas/finanzas.module.css";

/** Un movimiento en la lista del mes: categoría, si entró o salió, nota y monto. */
export function FilaMovimiento({ movimiento: m }: { movimiento: MovimientoPersonal }) {
  return (
    <li>
      <Link className={p.fila} href={`/finanzas/personal/${m.id}`}>
        <span className={p.icono}><Icono nombre={iconoMovimiento(m)} /></span>
        <span className={p.filaTexto}>
          <span className={p.filaTitulo}>{nombreCategoriaPersonal(m.tipo, m.categoria)}</span>
          <span className={p.filaDetalle}>{detalleMovimiento(m)}</span>
        </span>
        <span className={p.monto}>{montoConSigno(m)}</span>
      </Link>
    </li>
  );
}
