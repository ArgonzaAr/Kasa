"use client";
import { useId, useState } from "react";
import {
  claveDia, diasDelMes, eventosPorDia, INICIALES_SEMANA, pagosPorDia, puntosDelDia, sumarDias, textoDia, textoMes, type CuentaPorPagar,
} from "@kasa/compartido/dominio";
import type { Evento, Persona } from "@kasa/compartido/datos";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { useCalendario } from "./datos";
import { FilaEvento, FilaPago, fondoDe } from "./FilaEvento";
import c from "./calendario.module.css";

const MAX_PUNTOS = 3;

/** Un punto por integrante con algo ese día y, si hay pagos, el aro (SPEC 17). En el día elegido, todo en blanco. */
function Puntos({ eventos, pagos, elegido }: { eventos: Evento[]; pagos: number; elegido: boolean }) {
  const puntos = puntosDelDia(eventos);
  return (
    <span className={c.puntos} aria-hidden="true">
      {puntos.slice(0, MAX_PUNTOS).map((p) => (
        <span key={p.duenioId} className={c.punto} data-punto={p.color ?? "ninguno"} style={{ background: elegido ? "var(--kasa-sobre-marca)" : fondoDe(p.color) }} />
      ))}
      {puntos.length > MAX_PUNTOS ? <span className={c.mas}>+{puntos.length - MAX_PUNTOS}</span> : null}
      {pagos > 0 ? <span className={c.aro} data-pago="" /> : null}
    </span>
  );
}

const cuantos = (n: number) => (n === 0 ? "sin eventos" : n === 1 ? "1 evento" : `${n} eventos`);
const cuantosPagos = (n: number) => (n === 0 ? "" : n === 1 ? ", 1 pago" : `, ${n} pagos`);

/**
 * El mes en su tarjeta y, al lado, el detalle del día elegido (SPEC 17): un punto por
 * integrante y, para adultos, el aro de los pagos. `pagos` es null para quien no los ve.
 */
export function VistaMes({ familiaId, yo, personas, hoy, pagos }:
  { familiaId: string; yo: string; personas: Map<string, Persona>; hoy: Date; pagos: CuentaPorPagar[] | null }) {
  const idMes = useId();
  const [dia, setDia] = useState(hoy);
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const dias = diasDelMes(mes);
  const desde = dias[0];
  const hasta = sumarDias(dias[dias.length - 1], 1);
  const { eventos, error, recargar } = useCalendario(familiaId, desde.getTime(), hasta.getTime());
  const porDia = eventosPorDia(eventos ?? [], { desde, hasta });
  const pagosDe = pagosPorDia(pagos ?? []);
  const delDia = porDia.get(claveDia(dia)) ?? [];
  const pagosDelDia = pagosDe.get(claveDia(dia)) ?? [];
  const hoyClave = claveDia(hoy);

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
    <div className={c.dosColumnas}>
      <section className={c.tarjetaMes} aria-labelledby={idMes}>
        <div className={c.barraMes}>
          <h2 id={idMes} className={c.nombreMes} aria-live="polite">{textoMes(mes)}</h2>
          <button type="button" className={c.flecha} aria-label="Mes anterior" onClick={() => mover(-1)}>‹</button>
          <button type="button" className={c.flecha} aria-label="Mes siguiente" onClick={() => mover(1)}>›</button>
          <button type="button" className={c.hoy} onClick={() => elegir(hoy)}>Hoy</button>
        </div>
        <p className={c.ayuda}>Toca un día para ver su detalle.</p>
        {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
        <div role="group" aria-label={`Días de ${textoMes(mes)}`} aria-busy={eventos === null && !error} className={c.mes}>
          {INICIALES_SEMANA.map((inicial, i) => <span key={i} className={c.inicial} aria-hidden="true">{inicial}</span>)}
          {dias.map((d) => {
            const clave = claveDia(d);
            const suyos = porDia.get(clave) ?? [];
            const susPagos = pagosDe.get(clave)?.length ?? 0;
            const elegido = clave === claveDia(dia);
            return (
              <button key={clave} type="button" className={d.getMonth() === mes.getMonth() ? c.dia : c.diaFuera}
                aria-label={`${textoDia(d, hoy)}${eventos ? `, ${cuantos(suyos.length)}${cuantosPagos(susPagos)}` : ""}`}
                aria-pressed={elegido} aria-current={clave === hoyClave ? "date" : undefined} onClick={() => elegir(d)}>
                <span className={c.numero}>{d.getDate()}</span>
                <Puntos eventos={suyos} pagos={susPagos} elegido={elegido} />
              </button>
            );
          })}
        </div>
        <ul className={c.leyenda} aria-label="Colores">
          {[...personas].map(([id, p]) => (
            <li key={id}><span className={c.punto} style={{ background: fondoDe(p.color) }} aria-hidden="true" />{id === yo ? "Tú" : p.nombre}</li>
          ))}
          {pagos ? <li><span className={c.aro} aria-hidden="true" />Pagos</li> : null}
        </ul>
      </section>
      <section className={c.detalleDia} aria-label="Eventos del día" aria-live="polite">
        <h2 className={c.grupoTitulo}>{dia.getTime() === hoy.getTime() ? `Hoy, ${textoDia(dia, hoy)}` : textoDia(dia, hoy)}</h2>
        {eventos === null ? (error ? null : <Esqueleto filas={1} etiqueta="Cargando el calendario" />)
          : delDia.length || pagosDelDia.length ? (
            <ul className={c.lista}>
              {delDia.map((e) => <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} conHora />)}
              {pagosDelDia.map((p) => <FilaPago key={p.id} cuenta={p} hoy={hoyClave} />)}
            </ul>
          ) : <p className={c.ayuda}>Día libre. Usa Agregar para poner algo.</p>}
      </section>
    </div>
  );
}
