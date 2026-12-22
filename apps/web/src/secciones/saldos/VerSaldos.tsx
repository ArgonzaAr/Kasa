"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  confirmacionBorrarLiquidacion, ordenarLiquidaciones, ordenarSaldos, TEXTO_A_MANO, textoFechaGasto, textoLiquidacion, textoRegistro,
  type Liquidacion,
} from "@kasa/compartido/dominio";
import { borrarLiquidacion } from "@kasa/compartido/datos";
import { AvisoError } from "@/componentes/Formulario";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { supabase } from "@/lib/supabase";
import { useHoy } from "@/secciones/calendario/datos";
import { tomarAviso, useAdulto, useSaldos } from "./datos";
import { FilaSaldo } from "./FilaSaldo";
import f from "../finanzas/finanzas.module.css";
import s from "./saldos.module.css";

/** Quién debe a quién (RF-38) y el historial de pagos (RF-39). Solo adultos. */
export function VerSaldos() {
  const adulto = useAdulto();
  return adulto ? <Contenido key={adulto.yo} {...adulto} /> : null;
}

function Contenido({ yo, familiaId }: { yo: string; familiaId: string }) {
  const hoy = useHoy();
  const { leido, error, recargar } = useSaldos(familiaId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Aviso temporal al volver de registrar un pago.
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  async function actualizar() {
    setActualizando(true);
    setAviso(null);
    if (await recargar()) setAviso("Saldos actualizados");
    setActualizando(false);
  }

  async function borrar(l: Liquidacion) {
    if (!leido || !window.confirm(confirmacionBorrarLiquidacion(l, leido.saldos, yo, leido.personas))) return;
    setBorrando(l.id);
    setErrorAccion(null);
    try {
      await borrarLiquidacion(supabase(), l.id);
      setAviso("Pago borrado");
    } catch (e) {
      setErrorAccion((e as Error).message);
    } finally {
      await recargar();
      setBorrando(null);
    }
  }

  return (
    <div className={f.columna}>
      <Link className={f.regresar} href="/finanzas">‹ Finanzas</Link>
      <header className={f.encabezado}>
        <h1 className={f.titulo}>Quién debe a quién</h1>
        <button type="button" className={f.actualizar} disabled={actualizando} aria-busy={actualizando} onClick={() => void actualizar()}>
          <Icono nombre="reintentar" tamano={20} />{actualizando ? "Actualizando…" : "Actualizar"}
        </button>
      </header>
      <div role="status" aria-live="polite">{aviso ? <p className={f.avisoTemporal}>{aviso}</p> : null}</div>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {leido === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando quién debe a quién" />) : (
        <>
          <section className={f.seccion} aria-labelledby="titulo-saldos">
            <h2 id="titulo-saldos" className={f.subtitulo}>Saldos</h2>
            {leido.saldos.length ? (
              <ul className={s.lista}>
                {ordenarSaldos(leido.saldos, yo).map((x) => (
                  <FilaSaldo key={`${x.debeId}-${x.acreedorId}`} saldo={x} yo={yo} personas={leido.personas} actuales={leido.actuales} />
                ))}
              </ul>
            ) : <p className={s.aMano}>{TEXTO_A_MANO}</p>}
            <p className={f.ayuda}>Salen de los gastos divididos y de los pagos entre ustedes. No se editan a mano.</p>
          </section>

          <section className={f.seccion} aria-labelledby="titulo-pagos">
            <div className={f.encabezado}>
              <h2 id="titulo-pagos" className={f.subtitulo}>Historial de pagos</h2>
              <Link className={f.nuevo} href="/finanzas/saldos/nuevo">Registrar pago</Link>
            </div>
            <AvisoError mensaje={errorAccion} />
            {leido.pagos.length ? (
              <ul className={s.lista}>
                {ordenarLiquidaciones(leido.pagos).map((l) => {
                  const texto = textoLiquidacion(l, yo, leido.personas);
                  return (
                    <li key={l.id} className={s.fila}>
                      <span className={s.filaTexto}>
                        <span className={s.filaTitulo}>{texto}</span>
                        <span className={s.filaDetalle}>
                          {[textoFechaGasto(l.fecha, hoy), textoRegistro(l.creadoPor, yo, leido.personas)].filter(Boolean).join(". ")}
                        </span>
                      </span>
                      <button type="button" className={s.borrar} disabled={borrando === l.id} aria-label={`Borrar pago. ${texto}`}
                        onClick={() => void borrar(l)}>
                        Borrar
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className={f.ayuda}>Todavía no hay pagos registrados.</p>}
          </section>
        </>
      )}
    </div>
  );
}
