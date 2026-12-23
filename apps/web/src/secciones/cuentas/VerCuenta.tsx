"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  borradorDeCuenta, confirmacionBorrarCuenta, confirmacionBorrarMovimiento, montoDeMovimiento, movimientosDeCuentaPorDia, nombreCuenta,
  textoFechaGasto, textoMovimiento, textoSaldoCuenta, type MovimientoCuenta,
  avanceDeMeta, textoAvanceMeta, textoFaltaMeta,
} from "@kasa/compartido/dominio";
import { borrarCuenta, borrarMovimientoCuenta, editarCuenta } from "@kasa/compartido/datos";
import { AvisoError, Boton, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { supabase } from "@/lib/supabase";
import { useHoy } from "@/secciones/calendario/datos";
import f from "../finanzas/finanzas.module.css";
import s from "../saldos/saldos.module.css";
import m from "./cuentas.module.css";
import { dejarAviso, tomarAviso, useAdulto, useCuenta } from "./datos";
import { EditorCuenta } from "./EditorCuenta";

/** Una cuenta: saldo, Depósito, Retiro, Transferir e historial (RF-35, RF-36). */
export function VerCuenta() {
  const { id } = useParams<{ id: string }>();
  const adulto = useAdulto();
  return adulto ? <Contenido key={`${adulto.yo}-${id}`} id={id} familiaId={adulto.familiaId} /> : null;
}

function Contenido({ id, familiaId }: { id: string; familiaId: string }) {
  const router = useRouter();
  const hoy = useHoy();
  const { leido, error, recargar } = useCuenta(id, familiaId);
  const [editando, setEditando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);

  if (!leido) {
    return <div className={f.angosta}>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando la cuenta" />}</div>;
  }
  const { cuenta, saldo, movimientos } = leido;
  if (!cuenta) {
    return (
      <div className={f.angosta}>
        <EstadoVacio icono="finanzas" titulo="Esta cuenta ya no está" texto="Se borró o no la puedes ver." accion={{ texto: "Ir a Cuentas", href: "/finanzas/cuentas" }} />
      </div>
    );
  }
  if (editando) {
    return (
      <div className={f.angosta}>
        <h1 className={f.titulo}>Editar cuenta</h1>
        <EditorCuenta inicial={borradorDeCuenta(cuenta)} textoGuardar="Guardar cambios" alCancelar={() => setEditando(false)}
          alGuardar={async (b) => {
            await editarCuenta(supabase(), cuenta.id, b);
            setEditando(false);
            setAviso("Cuenta guardada");
            await recargar();
          }} />
      </div>
    );
  }

  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    setErrorAccion(null);
    try {
      await accion();
    } catch (e) {
      setErrorAccion((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }
  const borrarLaCuenta = () => {
    if (!window.confirm(confirmacionBorrarCuenta(cuenta.nombre, movimientos.length))) return;
    void hacer(async () => {
      await borrarCuenta(supabase(), cuenta.id);
      dejarAviso("Cuenta borrada");
      router.push("/finanzas/cuentas");
    });
  };
  const borrarElMovimiento = (m: MovimientoCuenta) => {
    if (!window.confirm(confirmacionBorrarMovimiento(m))) return;
    void hacer(async () => {
      await borrarMovimientoCuenta(supabase(), m.id);
      setAviso("Movimiento borrado");
      await recargar();
    });
  };

  return (
    <div className={f.columna}>
      <Link className={f.regresar} href="/finanzas/cuentas">‹ Cuentas</Link>
      <header>
        <h1 className={f.titulo}>{nombreCuenta(cuenta)}</h1>
        {cuenta.banco ? <p className={f.ayuda}>{cuenta.banco}</p> : null}
      </header>
      <div role="status" aria-live="polite">{aviso ? <p className={f.avisoTemporal}>{aviso}</p> : null}</div>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      <section className={s.tarjeta} aria-label="Saldo actual">
        <p className={f.ayuda}>Saldo actual</p>
        <p className={f.titulo}>{textoSaldoCuenta(saldo)}</p>
        {cuenta.metaCentavos !== null ? <AvanceMeta saldo={saldo} meta={cuenta.metaCentavos} /> : null}
      </section>
      <nav className={f.acciones} aria-label="Registrar un movimiento">
        <Link className={f.nuevo} href={`/finanzas/cuentas/${cuenta.id}/movimiento?tipo=deposito`}>Depósito</Link>
        <Link className={f.nuevo} href={`/finanzas/cuentas/${cuenta.id}/movimiento?tipo=retiro`}>Retiro</Link>
        <Link className={f.nuevo} href={`/finanzas/cuentas/${cuenta.id}/movimiento?tipo=transferencia`}>Transferir</Link>
      </nav>
      <AvisoError mensaje={errorAccion} />
      <section className={f.seccion} aria-labelledby="titulo-movimientos">
        <h2 id="titulo-movimientos" className={f.subtitulo}>Movimientos</h2>
        {movimientos.length === 0 ? <p className={f.ayuda}>Todavía no hay movimientos. El saldo es el inicial.</p> : movimientosDeCuentaPorDia(movimientos).map((d) => (
          <div key={d.fecha} className={f.grupo}>
            <h3 className={f.grupoTitulo}>{textoFechaGasto(d.fecha, hoy)}</h3>
            <ul className={s.lista}>
              {d.movimientos.map((m) => {
                const texto = textoMovimiento(m);
                return (
                  <li key={m.id} className={s.fila}>
                    <span className={s.filaTexto}>
                      <span className={s.filaTitulo}>{texto}</span>
                      {m.nota ? <span className={s.filaDetalle}>{m.nota}</span> : null}
                    </span>
                    <span className={f.monto} aria-hidden="true">{montoDeMovimiento(m)}</span>
                    {m.gastoId ? (
                      <Link className={s.pagar} href={`/finanzas/${m.gastoId}`} aria-label={`Ver el gasto. ${texto}`}>Ver gasto</Link>
                    ) : (
                      <button type="button" className={s.borrar} disabled={ocupado} aria-label={`Borrar. ${texto}`} onClick={() => borrarElMovimiento(m)}>Borrar</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
      <div className={f.acciones}>
        <Boton type="button" onClick={() => setEditando(true)}>Editar cuenta</Boton>
        <Boton type="button" secundario className={estilos.peligro} disabled={ocupado} onClick={borrarLaCuenta}>Borrar cuenta</Boton>
      </div>
    </div>
  );
}

/** La barra de la meta (SPEC 23): el avance se dice con texto y la barra lo repite. */
function AvanceMeta({ saldo, meta }: { saldo: number; meta: number }) {
  const texto = textoAvanceMeta(saldo, meta);
  const falta = textoFaltaMeta(saldo, meta);
  return (
    <div className={m.meta}>
      <div className={m.barra} role="img" aria-label={texto}>
        <span style={{ width: `${avanceDeMeta(saldo, meta).porcentaje}%` }} />
      </div>
      <p className={m.texto}>{texto}</p>
      {falta ? <p className={f.ayuda}>{falta}</p> : null}
    </div>
  );
}
