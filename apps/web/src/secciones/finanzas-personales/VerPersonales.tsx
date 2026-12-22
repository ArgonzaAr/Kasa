"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { claveDia, mesDe, sumarMeses, movimientosPorDia, textoFechaGasto, textoMesGastos } from "@kasa/compartido/dominio";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { useHoy } from "@/secciones/calendario/datos";
import { ControlFinanzas } from "../finanzas/ControlFinanzas";
import { tomarAviso, useMiId, useMovimientosDelMes } from "./datos";
import { FilaMovimiento } from "./FilaMovimiento";
import { ResumenPersonal } from "./ResumenPersonal";
import p from "../finanzas/finanzas.module.css";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";

/** Mis finanzas: lo que entró y salió en el mes. Solo las ve su dueño (RN-06). */
export function VerPersonales() {
  const yo = useMiId();
  return yo ? <Contenido key={yo} yo={yo} /> : null;
}

function Contenido({ yo }: { yo: string }) {
  const hoy = useHoy();
  const esteMes = mesDe(claveDia(hoy));
  // Sin elegir, el mes actual: así cambia solo el día 1.
  const [elegido, setElegido] = useState<string | null>(null);
  const mes = elegido ?? esteMes;
  const [aviso, setAviso] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const { movimientos, error, recargar } = useMovimientosDelMes(yo, mes);

  // Aviso temporal al volver de guardar o borrar.
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  function mover(n: number) {
    const destino = sumarMeses(mes, n);
    setElegido(destino >= esteMes ? null : destino);
  }
  async function actualizar() {
    setActualizando(true);
    setAviso(null);
    if (await recargar()) setAviso("Movimientos actualizados");
    setActualizando(false);
  }

  return (
    <div className={p.columna}>
      <EncabezadoPagina titulo="Finanzas">
        <Link className={p.nuevo} href="/finanzas/personal/nuevo">+ Registrar</Link>
      </EncabezadoPagina>
      <ControlFinanzas actual="mio" />
      <p className={p.ayuda}>Solo tú ves esto. No cuenta en los gastos de la casa.</p>
      <div role="status" aria-live="polite">{aviso ? <p className={p.avisoTemporal}>{aviso}</p> : null}</div>
      <div className={p.barraMes}>
        <button type="button" className={p.flecha} aria-label="Mes anterior" onClick={() => mover(-1)}>‹</button>
        <h2 className={p.nombreMes} aria-live="polite">{textoMesGastos(mes)}</h2>
        {mes < esteMes ? <button type="button" className={p.flecha} aria-label="Mes siguiente" onClick={() => mover(1)}>›</button>
          : <span className={p.sinFlecha} />}
        <button type="button" className={p.actualizar} disabled={actualizando} aria-busy={actualizando} onClick={() => void actualizar()}>
          <Icono nombre="reintentar" tamano={20} />{actualizando ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {movimientos === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando tus movimientos" />)
        : movimientos.length ? (
          <>
            <ResumenPersonal movimientos={movimientos} />
            {movimientosPorDia(movimientos).map((d) => (
              <section key={d.fecha} className={p.grupo} aria-label={textoFechaGasto(d.fecha, hoy)}>
                <h3 className={p.grupoTitulo}>{textoFechaGasto(d.fecha, hoy)}</h3>
                <ul className={p.lista}>{d.movimientos.map((m) => <FilaMovimiento key={m.id} movimiento={m} />)}</ul>
              </section>
            ))}
          </>
        ) : (
          <EstadoVacio icono="finanzas" titulo={`Aún no tienes movimientos en ${textoMesGastos(mes)}`}
            texto="Anota lo que ganas y lo que gastas para saber cuánto te queda. Nadie más lo ve."
            accion={{ texto: "Registrar", href: "/finanzas/personal/nuevo" }} />
        )}
    </div>
  );
}
