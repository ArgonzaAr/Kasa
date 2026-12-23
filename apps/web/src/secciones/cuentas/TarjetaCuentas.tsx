"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { nombreCuenta, textoMetaCorta, textoSaldoCuenta } from "@kasa/compartido/dominio";
import { BannerError } from "@/componentes/Estados";
import f from "../finanzas/finanzas.module.css";
import s from "../saldos/saldos.module.css";
import { useCuentas } from "./datos";

/**
 * Cuentas en Finanzas (De la casa): cada una con su saldo y Ver todo. Sin cuentas, un enlace
 * discreto para agregar la primera. `vuelta` cambia con Actualizar.
 */
export function TarjetaCuentas({ familiaId, vuelta }: { familiaId: string; vuelta: number }) {
  const { leido, error, recargar } = useCuentas(familiaId);
  const primera = useRef(vuelta);
  useEffect(() => {
    if (vuelta === primera.current) return;
    const t = setTimeout(() => void recargar(), 0);
    return () => clearTimeout(t);
  }, [vuelta, recargar]);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!leido) return null;
  if (leido.cuentas.length === 0) return <Link className={f.enlaceDato} href="/finanzas/cuentas/nueva">Agregar una cuenta compartida</Link>;
  return (
    <section className={s.tarjeta} aria-labelledby="titulo-tarjeta-cuentas">
      <div className={f.encabezado}>
        <h2 id="titulo-tarjeta-cuentas" className={f.subtitulo}>Cuentas</h2>
        <Link className={s.verTodo} href="/finanzas/cuentas">Ver todo</Link>
      </div>
      <ul className={s.listaCorta}>
        {leido.cuentas.map((c) => {
          const saldo = leido.saldos.get(c.id) ?? 0;
          const meta = c.metaCentavos !== null ? `, ${textoMetaCorta(saldo, c.metaCentavos)}` : "";
          return <li key={c.id}>{nombreCuenta(c)}: {textoSaldoCuenta(saldo)}{meta}</li>;
        })}
      </ul>
    </section>
  );
}
