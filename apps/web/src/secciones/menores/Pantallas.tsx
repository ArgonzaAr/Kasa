"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  claveDia, confirmacionBorrarAsignacion, CONCEPTOS_DINERO, dineroNuevo, esAdulto, historialMenor, LARGO_CONCEPTO, nombrePersona, textoFechaGasto,
  textoMovimientoMenor, textoSaldoMenor, validarDinero, type BorradorDinero, type MovimientoMenor,
} from "@kasa/compartido/dominio";
import { borrarAsignacion, darDinero, nuevoId } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { useHoy } from "@/secciones/calendario/datos";
import f from "../finanzas/finanzas.module.css";
import s from "../saldos/saldos.module.css";
import { dejarAviso, tomarAviso, useDineroDe, useMenores } from "./datos";

/** Quién soy y si puedo ver el dinero de `menorId`: un adulto, el de cualquiera; un Menor, el suyo. */
function useAcceso(menorId: string) {
  const { sesion, familia } = useCuenta();
  const router = useRouter();
  const adulto = esAdulto(familia?.rol);
  const permitido = !!sesion && !!familia && (adulto || sesion.user.id === menorId);
  useEffect(() => {
    if (sesion && familia && !permitido) router.replace("/finanzas");
  }, [sesion, familia, permitido, router]);
  return permitido ? { yo: sesion!.user.id, familiaId: familia!.id, adulto } : null;
}

function Historial({ movimientos, hoy, alBorrar }: { movimientos: MovimientoMenor[]; hoy: Date; alBorrar?: (m: MovimientoMenor) => void }) {
  if (movimientos.length === 0) return <p className={f.ayuda}>Todavía no hay movimientos.</p>;
  return (
    <ul className={s.lista}>
      {movimientos.map((m) => (
        <li key={`${m.tipo}-${m.id}`} className={s.fila}>
          <span className={s.filaTexto}>
            <span className={s.filaTitulo}>{m.tipo === "recibio" ? `${m.texto} ${m.monto}` : m.texto}</span>
            <span className={s.filaDetalle}>{[textoFechaGasto(m.fecha, hoy), m.tipo === "recibio" ? null : m.monto].filter(Boolean).join(". ")}</span>
          </span>
          {m.tipo === "recibio" && alBorrar ? (
            <button type="button" className={s.borrar} aria-label={`Borrar. ${textoMovimientoMenor(m)}`} onClick={() => alBorrar(m)}>Borrar</button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Tu dinero, arriba de Finanzas para el Menor (RF-40): saldo y lo último, con Ver todo. */
export function TuDinero({ yo, familiaId }: { yo: string; familiaId: string }) {
  const hoy = useHoy();
  const { leido, error, recargar } = useDineroDe(familiaId, yo);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!leido) return <Esqueleto filas={1} etiqueta="Cargando tu dinero" />;
  const movs = historialMenor({ menorId: yo, asignaciones: leido.asignaciones, gastos: leido.gastos, categorias: leido.categorias, paraElMenor: true });
  return (
    <section className={s.tarjeta} aria-labelledby="titulo-tu-dinero">
      <div className={f.encabezado}>
        <h2 id="titulo-tu-dinero" className={f.subtitulo}>Tu dinero</h2>
        <Link className={s.verTodo} href={`/finanzas/menores/${yo}`}>Ver todo</Link>
      </div>
      <p className={f.titulo}>{textoSaldoMenor(leido.dinero.saldoCentavos, true)}</p>
      <Historial movimientos={movs.slice(0, 3)} hoy={hoy} />
    </section>
  );
}

/** Dinero de los menores, en Finanzas para los adultos. Solo si la familia tiene algún Menor. */
export function TarjetaMenores({ familiaId }: { familiaId: string }) {
  const { menores, error, recargar } = useMenores(familiaId);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!menores || menores.length === 0) return null;
  return (
    <section className={s.tarjeta} aria-labelledby="titulo-tarjeta-menores">
      <h2 id="titulo-tarjeta-menores" className={f.subtitulo}>Dinero de los menores</h2>
      <ul className={s.lista}>
        {menores.map(({ menor, saldo }) => (
          <li key={menor.id}>
            <Link className={`${s.fila} ${s.filaEnlace}`} href={`/finanzas/menores/${menor.id}`}>
              <span className={s.filaTexto}><span className={s.filaTitulo}>{menor.nombre}</span></span>
              <span className={f.monto}>{textoSaldoMenor(saldo, false)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Dinero de un Menor: saldo, Dar dinero, Registrar compra para él e historial. El Menor ve el suyo. */
export function VerDineroMenor() {
  const { id } = useParams<{ id: string }>();
  const acceso = useAcceso(id);
  return acceso ? <Contenido key={id} menorId={id} {...acceso} /> : null;
}

function Contenido({ menorId, yo, familiaId, adulto }: { menorId: string; yo: string; familiaId: string; adulto: boolean }) {
  const hoy = useHoy();
  const { leido, error, recargar } = useDineroDe(familiaId, menorId);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  if (!leido) return <div className={f.angosta}>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando el dinero" />}</div>;
  const nombre = nombrePersona(menorId, "", leido.personas);
  const propio = menorId === yo;
  const movs = historialMenor({ menorId, asignaciones: leido.asignaciones, gastos: leido.gastos, categorias: leido.categorias, paraElMenor: propio });
  const borrar = (m: MovimientoMenor) => {
    if (m.tipo !== "recibio" || !window.confirm(confirmacionBorrarAsignacion(m.asignacion, nombre))) return;
    void (async () => {
      setErrorAccion(null);
      try {
        await borrarAsignacion(supabase(), m.id);
        setAviso("Borrado");
        await recargar();
      } catch (e) {
        setErrorAccion((e as Error).message);
      }
    })();
  };
  return (
    <div className={f.columna}>
      <Link className={f.regresar} href="/finanzas">‹ Finanzas</Link>
      <header>
        <h1 className={f.titulo}>{propio ? "Tu dinero" : `Dinero de ${nombre}`}</h1>
      </header>
      <div role="status" aria-live="polite">{aviso ? <p className={f.avisoTemporal}>{aviso}</p> : null}</div>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      <section className={s.tarjeta} aria-label="Saldo">
        <p className={f.titulo}>{textoSaldoMenor(leido.dinero.saldoCentavos, propio)}</p>
      </section>
      {adulto ? (
        <nav className={f.acciones} aria-label={`Dinero de ${nombre}`}>
          <Link className={f.nuevo} href={`/finanzas/menores/${menorId}/dar`}>Dar dinero</Link>
          <Link className={f.nuevo} href={`/finanzas/nuevo?para=${menorId}`}>Registrar compra para {nombre}</Link>
        </nav>
      ) : null}
      <AvisoError mensaje={errorAccion} />
      <section className={f.seccion} aria-labelledby="titulo-historial">
        <h2 id="titulo-historial" className={f.subtitulo}>Historial</h2>
        <Historial movimientos={movs} hoy={hoy} alBorrar={adulto ? borrar : undefined} />
      </section>
    </div>
  );
}

/** Dar dinero a un Menor (RF-40): Monto, Concepto (Domingo) y Fecha en Más opciones. */
export function DarDinero() {
  const { id } = useParams<{ id: string }>();
  const { sesion, familia } = useCuenta();
  const router = useRouter();
  const adulto = esAdulto(familia?.rol);
  useEffect(() => {
    if (familia && !adulto) router.replace("/finanzas");
  }, [familia, adulto, router]);
  const [vuelta, setVuelta] = useState(0);
  if (!sesion || !familia || !adulto) return null;
  return <FormularioDinero key={`${id}-${vuelta}`} menorId={id} familiaId={familia.id} alTerminar={() => setVuelta((v) => v + 1)} />;
}

function FormularioDinero({ menorId, familiaId, alTerminar }: { menorId: string; familiaId: string; alTerminar: () => void }) {
  const router = useRouter();
  const { leido } = useDineroDe(familiaId, menorId);
  const [id] = useState(nuevoId);
  const [campos, setCampos] = useState<BorradorDinero>(() => dineroNuevo(claveDia(new Date())));
  const [mas, setMas] = useState(false);
  const [fechaElegida, setFechaElegida] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (x: Partial<BorradorDinero>) => setCampos((p) => ({ ...p, ...x }));
  const nombre = leido ? nombrePersona(menorId, "", leido.personas) : "";
  const salir = () => {
    alTerminar();
    router.push(`/finanzas/menores/${menorId}`);
  };
  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const hoy = claveDia(new Date());
    const b = fechaElegida ? campos : { ...campos, fecha: hoy };
    const p = validarDinero(b, hoy);
    setProblema(p);
    if (p) return;
    setGuardando(true);
    try {
      await darDinero(supabase(), { id, familiaId, menorId, borrador: b, hoy });
      dejarAviso("Dinero guardado");
      salir();
    } catch (e) {
      setProblema((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <div className={f.angosta}>
      <h1 className={f.titulo}>{nombre ? `Dar dinero a ${nombre}` : "Dar dinero"}</h1>
      <form className={estilos.campos} onSubmit={guardar} noValidate>
        <Campo etiqueta="Monto" inputMode="decimal" autoComplete="off" placeholder="0.00" value={campos.monto} onChange={(e) => cambiar({ monto: e.target.value })} />
        <Campo etiqueta="Concepto" value={campos.concepto} maxLength={LARGO_CONCEPTO} autoComplete="off" onChange={(e) => cambiar({ concepto: e.target.value })} />
        <div className={f.chips} role="group" aria-label="Conceptos sugeridos">
          {CONCEPTOS_DINERO.map((c) => (
            <button key={c} type="button" className={f.chip} aria-pressed={campos.concepto === c} onClick={() => cambiar({ concepto: c })}>{c}</button>
          ))}
        </div>
        <button type="button" className={f.enlace} aria-expanded={mas} onClick={() => setMas(!mas)}>{mas ? "Menos opciones" : "Más opciones"}</button>
        {mas ? (
          <Campo etiqueta="Fecha" type="date" max={claveDia(new Date())} value={fechaElegida ? campos.fecha : claveDia(new Date())}
            onChange={(e) => {
              setFechaElegida(true);
              cambiar({ fecha: e.target.value });
            }} />
        ) : null}
        <AvisoError mensaje={problema} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={guardando}>Dar dinero</Boton>
          <Boton type="button" secundario onClick={salir} disabled={guardando}>Cancelar</Boton>
        </div>
      </form>
    </div>
  );
}
