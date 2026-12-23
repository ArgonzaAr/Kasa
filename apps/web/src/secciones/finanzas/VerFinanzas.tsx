"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  claveDia, esAdulto, filtrarGastos, gastosPorDia, hayFiltros, mesDe, nombrePersona, SIN_FILTROS, sumarMeses, textoFechaGasto, textoMesGastos,
  type FiltroGastos, type Rol,
} from "@kasa/compartido/dominio";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { useCuenta } from "@/lib/cuenta";
import { useHoy } from "@/secciones/calendario/datos";
import { TarjetaCuentas } from "@/secciones/cuentas/TarjetaCuentas";
import { TarjetaMenores, TuDinero } from "@/secciones/menores/Pantallas";
import { TarjetaPorPagar } from "@/secciones/por-pagar/Pantallas";
import { TarjetaSaldos } from "@/secciones/saldos/TarjetaSaldos";
import { tomarAviso, useGastosDelMes } from "./datos";
import { ControlFinanzas } from "./ControlFinanzas";
import { FilaGasto } from "./FilaGasto";
import { FiltrosGastos } from "./FiltrosGastos";
import { ResumenMes } from "./ResumenMes";
import f from "./finanzas.module.css";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";

/** Finanzas: los gastos del mes. Un adulto ve los de la casa; un Menor, solo los suyos (lo decide la base). */
export function VerFinanzas() {
  const { sesion, familia } = useCuenta();
  // La fecha de hoy solo se calcula en el navegador, ya con sesión (cacheComponents no la permite al prerenderizar).
  if (!familia || !sesion) return null;
  return <Contenido familiaId={familia.id} yo={sesion.user.id} rol={familia.rol} />;
}

function Contenido({ familiaId, yo, rol }: { familiaId: string; yo: string; rol: Rol }) {
  const hoy = useHoy();
  const esteMes = mesDe(claveDia(hoy));
  // Sin elegir, el mes actual: así cambia solo el día 1.
  const [elegido, setElegido] = useState<string | null>(null);
  const mes = elegido ?? esteMes;
  const [filtro, setFiltro] = useState<FiltroGastos>(SIN_FILTROS);
  const [aviso, setAviso] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);
  // Cambia con cada Actualizar, para que la tarjeta de saldos también lea de nuevo.
  const [vuelta, setVuelta] = useState(0);
  const { leido, error, recargar } = useGastosDelMes(familiaId, mes);
  const adulto = esAdulto(rol);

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
    setVuelta((v) => v + 1);
    if (await recargar()) setAviso("Gastos actualizados");
    setActualizando(false);
  }

  const visibles = leido ? filtrarGastos(leido.gastos, filtro) : [];
  const filtrado = hayFiltros(filtro);
  return (
    <div className={f.pagina}>
      <EncabezadoPagina titulo="Finanzas">
        <Link className={f.nuevo} href="/finanzas/nuevo">+ Nuevo gasto</Link>
      </EncabezadoPagina>
      {adulto ? <ControlFinanzas actual="casa" /> : <TuDinero key={vuelta} yo={yo} familiaId={familiaId} />}
      <div role="status" aria-live="polite">{aviso ? <p className={f.avisoTemporal}>{aviso}</p> : null}</div>
      <div className={f.barraMes}>
        <button type="button" className={f.flecha} aria-label="Mes anterior" onClick={() => mover(-1)}>‹</button>
        <h2 className={f.nombreMes} aria-live="polite">{textoMesGastos(mes)}</h2>
        {mes < esteMes ? <button type="button" className={f.flecha} aria-label="Mes siguiente" onClick={() => mover(1)}>›</button>
          : <span className={f.sinFlecha} />}
        <button type="button" className={f.actualizar} disabled={actualizando} aria-busy={actualizando} onClick={() => void actualizar()}>
          <Icono nombre="reintentar" tamano={20} />{actualizando ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {leido === null ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando los gastos" />) : (
        <>
          {leido.gastos.length || filtrado ? (
            <ResumenMes gastos={visibles} categorias={leido.categorias} conCategorias={adulto}
              etiqueta={adulto ? (filtrado ? "Suma con estos filtros" : "Total del mes") : "Tus gastos"} />
          ) : null}
          {adulto ? (
            <div className={f.tarjetas}>
              <TarjetaPorPagar familiaId={familiaId} vuelta={vuelta} />
              <TarjetaSaldos yo={yo} familiaId={familiaId} vuelta={vuelta} />
              <TarjetaCuentas familiaId={familiaId} vuelta={vuelta} />
              <TarjetaMenores key={vuelta} familiaId={familiaId} />
            </div>
          ) : null}
          {adulto && (leido.gastos.length || filtrado) ? (
            <FiltrosGastos gastos={leido.gastos} categorias={leido.categorias} filtro={filtro} alCambiar={setFiltro}
              nombrar={(id) => nombrePersona(id, yo, leido.personas)} />
          ) : null}
          {visibles.length ? gastosPorDia(visibles).map((d) => (
            <section key={d.fecha} className={f.grupo} aria-label={textoFechaGasto(d.fecha, hoy)}>
              <h3 className={f.grupoTitulo}>{textoFechaGasto(d.fecha, hoy)}</h3>
              <ul className={f.lista}>
                {d.gastos.map((g) => <FilaGasto key={g.id} gasto={g} yo={yo} categorias={leido.categorias} personas={leido.personas} />)}
              </ul>
            </section>
          )) : filtrado ? <p className={f.ayuda}>Ningún gasto de este mes coincide con los filtros.</p> : (
            <EstadoVacio icono="finanzas" titulo={`Aún no hay gastos en ${textoMesGastos(mes)}`}
              texto={adulto ? "Registra lo que se paga en casa para saber cuánto llevan." : "Aquí verás lo que gastas y lo que se compra para ti."}
              accion={{ texto: "Registrar gasto", href: "/finanzas/nuevo" }} />
          )}
        </>
      )}
    </div>
  );
}
