"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { saldosParaTarjeta, TEXTO_A_MANO, textoSaldo } from "@kasa/compartido/dominio";
import { BannerError } from "@/componentes/Estados";
import { useTarjetaSaldos } from "./datos";
import f from "../finanzas/finanzas.module.css";
import s from "./saldos.module.css";

/**
 * Quién debe a quién en Finanzas (De la casa): hasta tres saldos, los míos primero, y Ver
 * todo. Solo aparece si la familia ya dividió algún gasto o registró algún pago.
 * `vuelta` cambia cuando Finanzas se actualiza, para leer de nuevo.
 */
export function TarjetaSaldos({ yo, familiaId, vuelta }: { yo: string; familiaId: string; vuelta: number }) {
  const { leido, error, recargar } = useTarjetaSaldos(familiaId, true);
  const primera = useRef(vuelta);
  useEffect(() => {
    if (vuelta === primera.current) return;
    const t = setTimeout(() => void recargar(), 0);
    return () => clearTimeout(t);
  }, [vuelta, recargar]);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!leido || !leido.hay) return null;
  const visibles = saldosParaTarjeta(leido.saldos, yo);
  return (
    <section className={s.tarjeta} aria-labelledby="titulo-tarjeta-saldos">
      <div className={f.encabezado}>
        <h2 id="titulo-tarjeta-saldos" className={f.subtitulo}>Quién debe a quién</h2>
        <Link className={s.verTodo} href="/finanzas/saldos">Ver todo</Link>
      </div>
      {visibles.length ? (
        <ul className={s.listaCorta}>
          {visibles.map((x) => <li key={`${x.debeId}-${x.acreedorId}`}>{textoSaldo(x, yo, leido.personas)}</li>)}
        </ul>
      ) : <p className={s.aMano}>{TEXTO_A_MANO}</p>}
    </section>
  );
}
