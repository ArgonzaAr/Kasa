"use client";
import { useState } from "react";
import { claveDia, diasDelMes, eventosPorDia, INICIALES_SEMANA, sumarDias, textoDia, textoMes } from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { useCalendario } from "./datos";
import { FilaEvento, fondoDe } from "./FilaEvento";
import c from "./calendario.module.css";

const MAX_PUNTOS = 3;

function Puntos({ eventos }: { eventos: Evento[] }) {
  return (
    <span className={c.puntos} aria-hidden="true">
      {eventos.slice(0, MAX_PUNTOS).map((e) => <span key={`${e.id}-${e.inicio}`} className={c.punto} style={{ background: fondoDe(e.color) }} />)}
      {eventos.length > MAX_PUNTOS ? <span className={c.mas}>+{eventos.length - MAX_PUNTOS}</span> : null}
    </span>
  );
}

const cuantos = (n: number) => (n === 0 ? "sin eventos" : n === 1 ? "1 evento" : `${n} eventos`);

/** Cuadrícula del mes con un punto por evento; abajo, lo del día elegido. */
export function VistaMes({ familiaId, yo, personas, hoy }: { familiaId: string; yo: string; personas: Map<string, Persona>; hoy: Date }) {
  const [dia, setDia] = useState(hoy);
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const dias = diasDelMes(mes);
  const desde = dias[0];
  const hasta = sumarDias(dias[dias.length - 1], 1);
  const { eventos, error, recargar } = useCalendario(familiaId, desde.getTime(), hasta.getTime());
  const porDia = eventosPorDia(eventos ?? [], { desde, hasta });
  const delDia = porDia.get(claveDia(dia)) ?? [];

  function elegir(d: Date) {
    setDia(d);
    setMes(new Date(d.getFullYear(), d.getMonth(), 1));
  }
  function mover(n: number) {
    const destino = new Date(mes.getFullYear(), mes.getMonth() + n, 1);
    const esEsteMes = destino.getFullYear() === hoy.getFullYear() && destino.getMonth() === hoy.getMonth();
    elegir(esEsteMes ? hoy : destino);
  }

  return (
    <>
      <div className={c.barraMes}>
        <button type="button" className={c.flecha} aria-label="Mes anterior" onClick={() => mover(-1)}>‹</button>
        <h2 className={c.nombreMes} aria-live="polite">{textoMes(mes)}</h2>
        <button type="button" className={c.flecha} aria-label="Mes siguiente" onClick={() => mover(1)}>›</button>
        <button type="button" className={c.hoy} onClick={() => elegir(hoy)}>Hoy</button>
      </div>
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      <div role="group" aria-label={`Días de ${textoMes(mes)}`} aria-busy={eventos === null && !error} className={c.mes}>
        {INICIALES_SEMANA.map((inicial, i) => <span key={i} className={c.inicial} aria-hidden="true">{inicial}</span>)}
        {dias.map((d) => {
          const clave = claveDia(d);
          const suyos = porDia.get(clave) ?? [];
          return (
            <button key={clave} type="button" className={d.getMonth() === mes.getMonth() ? c.dia : c.diaFuera}
              aria-label={`${textoDia(d, hoy)}${eventos ? `, ${cuantos(suyos.length)}` : ""}`}
              aria-pressed={clave === claveDia(dia)} aria-current={clave === claveDia(hoy) ? "date" : undefined} onClick={() => elegir(d)}>
              <span className={c.numero}>{d.getDate()}</span>
              <Puntos eventos={suyos} />
            </button>
          );
        })}
      </div>
      <section className={c.grupo} aria-label="Eventos del día">
        <h2 className={c.grupoTitulo}>{textoDia(dia, hoy)}</h2>
        {eventos === null ? (error ? null : <Esqueleto filas={1} etiqueta="Cargando el calendario" />)
          : delDia.length ? (
            <ul className={c.lista}>{delDia.map((e) => <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} />)}</ul>
          ) : <p className={c.ayuda}>No hay nada este día.</p>}
      </section>
    </>
  );
}
