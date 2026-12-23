"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { nombreCuenta, sumarSaldos, textoMetaCorta, textoSaldoCuenta } from "@kasa/compartido/dominio";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import f from "../finanzas/finanzas.module.css";
import s from "../saldos/saldos.module.css";
import { tomarAviso, useAdulto, useCuentas } from "./datos";

/** Cuentas compartidas (RF-36): cada una con su saldo y el total. Solo adultos. */
export function VerCuentas() {
  const adulto = useAdulto();
  return adulto ? <Contenido key={adulto.yo} familiaId={adulto.familiaId} /> : null;
}

function Contenido({ familiaId }: { familiaId: string }) {
  const { leido, error, recargar } = useCuentas(familiaId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  async function actualizar() {
    setActualizando(true);
    setAviso(null);
    if (await recargar()) setAviso("Cuentas actualizadas");
    setActualizando(false);
  }
  return (
    <div className={f.columna}>
      <Link className={f.regresar} href="/finanzas">‹ Finanzas</Link>
      <header className={f.encabezado}>
        <h1 className={f.titulo}>Cuentas</h1>
        <Link className={f.nuevo} href="/finanzas/cuentas/nueva">+ Nueva cuenta</Link>
      </header>
      <div className={f.barraMes}>
        <button type="button" className={f.actualizar} disabled={actualizando} aria-busy={actualizando} onClick={() => void actualizar()}>
          <Icono nombre="reintentar" tamano={20} />{actualizando ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      <div role="status" aria-live="polite">{aviso ? <p className={f.avisoTemporal}>{aviso}</p> : null}</div>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {leido === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando las cuentas" />) : leido.cuentas.length === 0 ? (
        <EstadoVacio icono="finanzas" titulo="Todavía no hay cuentas compartidas"
          texto="Registra la cuenta del banco que usa la casa para saber cuánto tiene." accion={{ texto: "Agregar cuenta", href: "/finanzas/cuentas/nueva" }} />
      ) : (
        <>
          <section className={s.tarjeta} aria-label="Total de las cuentas">
            <p className={f.ayuda}>Total de las cuentas</p>
            <p className={f.titulo}>{textoSaldoCuenta(sumarSaldos(leido.saldos))}</p>
          </section>
          <ul className={s.lista}>
            {leido.cuentas.map((c) => (
              <li key={c.id}>
                <Link className={`${s.fila} ${s.filaEnlace}`} href={`/finanzas/cuentas/${c.id}`}>
                  <span className={s.filaTexto}>
                    <span className={s.filaTitulo}>{nombreCuenta(c)}</span>
                    {c.banco || c.metaCentavos !== null ? (
                      <span className={s.filaDetalle}>
                        {[c.banco, c.metaCentavos !== null ? textoMetaCorta(leido.saldos.get(c.id) ?? 0, c.metaCentavos) : null].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </span>
                  <span className={f.monto}>{textoSaldoCuenta(leido.saldos.get(c.id) ?? 0)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
