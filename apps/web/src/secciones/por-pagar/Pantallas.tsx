"use client";
import { useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  agruparPorPagar, borradorDeCuentaPorPagar, borradorDePago, claveDia, confirmacionBorrarPorPagar, confirmacionDeshacerPago, cuentaPorPagarNueva,
  detalleCuentaPorPagar, esAdulto, estadoEfectivo, montoPorPagar, nombreCuenta, nombrePersona, textoFechaGasto, textoRepeticion, textoSiguiente, textoVencimiento,
  validarPago, AVISOS_PAGO, type BorradorPago, type CuentaPorPagar,
} from "@kasa/compartido/dominio";
import { borrarCuentaPorPagar, deshacerPago, guardarCuentaPorPagar, nuevoId, pagarCuenta } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { supabase } from "@/lib/supabase";
import { useHoy } from "@/secciones/calendario/datos";
import f from "../finanzas/finanzas.module.css";
import s from "../saldos/saldos.module.css";
import p from "./porPagar.module.css";
import { dejarAviso, tomarAviso, useAdulto, useCuentaPorPagar, usePorPagar } from "./datos";
import { EditorPorPagar } from "./EditorPorPagar";

function useAviso() {
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  return [aviso, setAviso] as const;
}

/** Una fila: nombre, monto, vencimiento y repetición. Vencida en rojo y con la palabra (RF-33). */
function FilaPorPagar({ c, hoy }: { c: CuentaPorPagar; hoy: string }) {
  const vencida = estadoEfectivo(c, hoy) === "vencida";
  return (
    <li>
      <Link className={`${s.fila} ${s.filaEnlace} ${vencida ? p.vencida : ""}`} href={`/finanzas/por-pagar/${c.id}`}>
        <span className={s.filaTexto}>
          <span className={s.filaTitulo}>{c.nombre}</span>
          <span className={`${s.filaDetalle} ${vencida ? p.textoVencida : ""}`}>{detalleCuentaPorPagar(c, hoy)}</span>
        </span>
        <span className={f.monto}>{montoPorPagar(c)}</span>
      </Link>
    </li>
  );
}

/** Por pagar (RF-30, RF-33): vencidas, pendientes por fecha y pagadas recientes. Solo adultos. */
export function VerPorPagar() {
  const adulto = useAdulto();
  const hoy = claveDia(useHoy());
  const { cuentas, error, recargar } = usePorPagar(adulto?.familiaId ?? "", hoy, !!adulto);
  const [aviso, setAviso] = useAviso();
  const [actualizando, setActualizando] = useState(false);
  if (!adulto) return null;
  async function actualizar() {
    setActualizando(true);
    setAviso(null);
    if (await recargar()) setAviso("Cuentas por pagar actualizadas");
    setActualizando(false);
  }
  const g = cuentas ? agruparPorPagar(cuentas, hoy) : null;
  const grupo = (titulo: string, lista: CuentaPorPagar[]) => (lista.length ? (
    <section className={f.seccion} aria-label={titulo}>
      <h2 className={f.subtitulo}>{titulo}</h2>
      <ul className={s.lista}>{lista.map((c) => <FilaPorPagar key={c.id} c={c} hoy={hoy} />)}</ul>
    </section>
  ) : null);
  return (
    <div className={f.columna}>
      <Link className={f.regresar} href="/finanzas">‹ Finanzas</Link>
      <header className={f.encabezado}>
        <h1 className={f.titulo}>Por pagar</h1>
        <Link className={f.nuevo} href="/finanzas/por-pagar/nueva">+ Nueva</Link>
      </header>
      <div className={f.barraMes}>
        <button type="button" className={f.actualizar} disabled={actualizando} aria-busy={actualizando} onClick={() => void actualizar()}>
          <Icono nombre="reintentar" tamano={20} />{actualizando ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      <div role="status" aria-live="polite">{aviso ? <p className={f.avisoTemporal}>{aviso}</p> : null}</div>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {!g ? (error ? null : <Esqueleto filas={3} etiqueta="Cargando lo que hay por pagar" />)
        : g.vencidas.length + g.pendientes.length + g.pagadas.length === 0 ? (
          <EstadoVacio icono="finanzas" titulo="No hay nada por pagar" texto="Anota la luz, la renta o la colegiatura y te avisamos antes de la fecha."
            accion={{ texto: "Agregar cuenta por pagar", href: "/finanzas/por-pagar/nueva" }} />
        ) : (
          <>
            {grupo("Vencidas", g.vencidas)}
            {grupo("Pendientes", g.pendientes)}
            {grupo("Pagadas", g.pagadas)}
          </>
        )}
    </div>
  );
}

/** Nueva cuenta por pagar (RF-30); también desde el +. */
export function NuevaPorPagar() {
  const adulto = useAdulto();
  const [vuelta, setVuelta] = useState(0);
  return adulto ? <FormularioNueva key={vuelta} familiaId={adulto.familiaId} alTerminar={() => setVuelta((v) => v + 1)} /> : null;
}

function FormularioNueva({ familiaId, alTerminar }: { familiaId: string; alTerminar: () => void }) {
  const router = useRouter();
  const [id] = useState(nuevoId);
  const [inicial] = useState(() => cuentaPorPagarNueva(claveDia(new Date())));
  const salir = () => {
    alTerminar();
    router.push("/finanzas/por-pagar");
  };
  return (
    <div className={f.angosta}>
      <h1 className={f.titulo}>Nueva cuenta por pagar</h1>
      <EditorPorPagar inicial={inicial} textoGuardar="Guardar" alCancelar={salir}
        alGuardar={async (borrador) => {
          await guardarCuentaPorPagar(supabase(), { id, nuevo: true, familiaId, borrador });
          dejarAviso("Cuenta por pagar guardada");
          salir();
        }} />
    </div>
  );
}

/** Una cuenta por pagar: datos, Marcar como pagada, Editar, Borrar y, ya pagada, Deshacer pago. */
export function VerCuentaPorPagar() {
  const { id } = useParams<{ id: string }>();
  const adulto = useAdulto();
  return adulto ? <Detalle key={id} id={id} yo={adulto.yo} familiaId={adulto.familiaId} /> : null;
}

function Detalle({ id, yo, familiaId }: { id: string; yo: string; familiaId: string }) {
  const router = useRouter();
  const hoyFecha = useHoy();
  const hoy = claveDia(hoyFecha);
  const { leido, error, recargar } = useCuentaPorPagar(id, familiaId);
  const [editando, setEditando] = useState(false);
  const [aviso, setAviso] = useAviso();
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  if (!leido) return <div className={f.angosta}>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando" />}</div>;
  const c = leido.cuenta;
  if (!c) {
    return <div className={f.angosta}><EstadoVacio icono="finanzas" titulo="Esta cuenta ya no está" texto="Se borró o no la puedes ver." accion={{ texto: "Ir a Por pagar", href: "/finanzas/por-pagar" }} /></div>;
  }
  if (editando) {
    return (
      <div className={f.angosta}>
        <h1 className={f.titulo}>Editar cuenta por pagar</h1>
        <EditorPorPagar inicial={borradorDeCuentaPorPagar(c)} editando textoGuardar="Guardar cambios" alCancelar={() => setEditando(false)}
          alGuardar={async (borrador) => {
            await guardarCuentaPorPagar(supabase(), { id: c.id, nuevo: false, familiaId, borrador });
            setEditando(false);
            setAviso("Cuenta por pagar guardada");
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
  const estado = estadoEfectivo(c, hoy);
  const personas = new Map(leido.integrantes.map((i) => [i.id, { nombre: i.nombre }]));
  const aviso_ = AVISOS_PAGO.find((a) => a.valor === c.avisoDias)?.texto;
  return (
    <article className={f.angosta}>
      <Link className={f.regresar} href="/finanzas/por-pagar">‹ Por pagar</Link>
      <header>
        <h1 className={f.titulo}>{c.nombre}</h1>
        <p className={`${f.ayuda} ${estado === "vencida" ? p.textoVencida : ""}`}>
          {estado === "vencida" ? "Vencida. " : ""}{textoVencimiento(c, hoy)}
        </p>
      </header>
      <div role="status" aria-live="polite">{aviso ? <p className={f.avisoTemporal}>{aviso}</p> : null}</div>
      <dl className={f.datos}>
        <div><dt>Monto</dt><dd>{montoPorPagar(c)}</dd></div>
        <div><dt>Fecha límite</dt><dd>{textoFechaGasto(c.fechaLimite, hoyFecha)}</dd></div>
        <div><dt>Repetir</dt><dd>{textoRepeticion(c.regla) ?? "No se repite"}</dd></div>
        <div><dt>Avisar</dt><dd>{aviso_ ?? "Sin aviso"}</dd></div>
        {c.estado === "pagada" && c.pagadaPor ? <div><dt>La pagó</dt><dd>{nombrePersona(c.pagadaPor, yo, personas)}</dd></div> : null}
        {c.gastoId ? <div><dt>Gasto</dt><dd><Link className={f.enlaceDato} href={`/finanzas/${c.gastoId}`}>Ver gasto</Link></dd></div> : null}
      </dl>
      {c.estado !== "pagada" && textoSiguiente(c) ? <p className={f.ayuda}>{textoSiguiente(c)}</p> : null}
      <AvisoError mensaje={errorAccion} />
      <div className={f.acciones}>
        {c.estado === "pagada" ? (
          <Boton type="button" secundario disabled={ocupado} onClick={() => {
            if (!window.confirm(confirmacionDeshacerPago(c))) return;
            void hacer(async () => {
              await deshacerPago(supabase(), c.id);
              setAviso("Pago deshecho");
              await recargar();
            });
          }}>Deshacer pago</Boton>
        ) : (
          <>
            <Link className={f.nuevo} href={`/finanzas/por-pagar/${c.id}/pagar`}>Marcar como pagada</Link>
            <Boton type="button" secundario onClick={() => setEditando(true)}>Editar</Boton>
          </>
        )}
        <Boton type="button" secundario className={estilos.peligro} disabled={ocupado} onClick={() => {
          if (!window.confirm(confirmacionBorrarPorPagar(c.nombre))) return;
          void hacer(async () => {
            await borrarCuentaPorPagar(supabase(), c.id);
            dejarAviso("Cuenta por pagar borrada");
            router.push("/finanzas/por-pagar");
          });
        }}>Borrar</Boton>
      </div>
    </article>
  );
}

/** Marcar como pagada (RF-31): quién, cuándo, desde qué cuenta, el monto y registrar el gasto (RN-12). */
export function PagarCuenta() {
  const { id } = useParams<{ id: string }>();
  const adulto = useAdulto();
  const [vuelta, setVuelta] = useState(0);
  return adulto ? <FormularioPago key={`${id}-${vuelta}`} id={id} yo={adulto.yo} familiaId={adulto.familiaId} alTerminar={() => setVuelta((v) => v + 1)} /> : null;
}

function FormularioPago({ id, yo, familiaId, alTerminar }: { id: string; yo: string; familiaId: string; alTerminar: () => void }) {
  const router = useRouter();
  const { leido, error, recargar } = useCuentaPorPagar(id, familiaId);
  const [gastoId] = useState(nuevoId);
  const [campos, setCampos] = useState<BorradorPago | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const ids = { pago: useId(), cuenta: useId(), categoria: useId(), registrar: useId() };
  const salir = () => {
    alTerminar();
    router.push(`/finanzas/por-pagar/${id}`);
  };
  if (!leido) return <div className={f.angosta}>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando" />}</div>;
  const c = leido.cuenta;
  if (!c || c.estado === "pagada") {
    return <div className={f.angosta}><EstadoVacio icono="finanzas" titulo={c ? "Ya está pagada" : "Esta cuenta ya no está"} texto="Revisa Por pagar." accion={{ texto: "Ir a Por pagar", href: "/finanzas/por-pagar" }} /></div>;
  }
  const b = campos ?? borradorDePago({ yo, cuenta: c, categorias: leido.categorias, hoy: claveDia(new Date()) });
  const cambiar = (x: Partial<BorradorPago>) => setCampos({ ...b, ...x });
  const adultos = leido.integrantes.filter((i) => esAdulto(i.rol));

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const hoy = claveDia(new Date());
    const p_ = validarPago(b, hoy);
    setProblema(p_);
    if (p_) return;
    setGuardando(true);
    try {
      await pagarCuenta(supabase(), { id, gastoId, borrador: b, hoy });
      dejarAviso(b.registrarGasto ? "Pagada; se registró el gasto" : "Pagada");
      salir();
    } catch (e) {
      setProblema((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className={f.angosta}>
      <header>
        <h1 className={f.titulo}>Pagar {c.nombre}</h1>
        {textoSiguiente(c) ? <p className={f.ayuda}>{textoSiguiente(c)}</p> : null}
      </header>
      <form className={estilos.campos} onSubmit={guardar} noValidate>
        <div className={estilos.campo}>
          <label htmlFor={ids.pago} className={estilos.etiqueta}>Quién pagó</label>
          <select id={ids.pago} className={estilos.entrada} value={b.pagoId} onChange={(e) => cambiar({ pagoId: e.target.value })}>
            {adultos.map((i) => <option key={i.id} value={i.id}>{i.id === yo ? "Yo" : i.nombre}</option>)}
          </select>
        </div>
        <Campo etiqueta="Fecha" type="date" max={claveDia(new Date())} value={b.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
        <Campo etiqueta="Monto" inputMode="decimal" autoComplete="off" value={b.monto} ayuda="Puede variar del de la cuenta; la siguiente conserva el original."
          onChange={(e) => cambiar({ monto: e.target.value })} />
        <label className={p.casilla} htmlFor={ids.registrar}>
          <input id={ids.registrar} type="checkbox" checked={b.registrarGasto} onChange={(e) => cambiar({ registrarGasto: e.target.checked })} />
          Registrar el gasto
        </label>
        {b.registrarGasto ? (
          <>
            <div className={estilos.campo}>
              <label htmlFor={ids.categoria} className={estilos.etiqueta}>Categoría</label>
              <select id={ids.categoria} className={estilos.entrada} value={b.categoriaId ?? ""} onChange={(e) => cambiar({ categoriaId: e.target.value || null })}>
                {leido.categorias.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            </div>
            {leido.cuentas.length ? (
              <div className={estilos.campo}>
                <label htmlFor={ids.cuenta} className={estilos.etiqueta}>Desde qué cuenta</label>
                <select id={ids.cuenta} className={estilos.entrada} value={b.cuentaId ?? ""} onChange={(e) => cambiar({ cuentaId: e.target.value || null })}>
                  <option value="">Ninguna</option>
                  {leido.cuentas.map((x) => <option key={x.id} value={x.id}>{nombreCuenta(x)}</option>)}
                </select>
              </div>
            ) : null}
          </>
        ) : <p className={estilos.ayuda}>Se marca pagada sin registrar un gasto.</p>}
        <AvisoError mensaje={problema} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={guardando}>Marcar como pagada</Boton>
          <Boton type="button" secundario onClick={salir} disabled={guardando}>Cancelar</Boton>
        </div>
      </form>
    </div>
  );
}

/** Por pagar en Finanzas (De la casa): lo próximo y Ver todo. Solo si hay alguna cuenta por pagar. */
export function TarjetaPorPagar({ familiaId, vuelta }: { familiaId: string; vuelta: number }) {
  const hoy = claveDia(useHoy());
  const { cuentas, error, recargar } = usePorPagar(familiaId, hoy);
  const [visto] = useState(vuelta);
  useEffect(() => {
    if (vuelta === visto) return;
    const t = setTimeout(() => void recargar(), 0);
    return () => clearTimeout(t);
  }, [vuelta, visto, recargar]);
  if (error) return <BannerError mensaje={error} alReintentar={() => void recargar()} />;
  if (!cuentas || cuentas.length === 0) return null;
  const g = agruparPorPagar(cuentas, hoy);
  const proximas = [...g.vencidas, ...g.pendientes].slice(0, 3);
  return (
    <section className={s.tarjeta} aria-labelledby="titulo-tarjeta-por-pagar">
      <div className={f.encabezado}>
        <h2 id="titulo-tarjeta-por-pagar" className={f.subtitulo}>Por pagar</h2>
        <Link className={s.verTodo} href="/finanzas/por-pagar">Ver todo</Link>
      </div>
      {proximas.length ? (
        <ul className={s.listaCorta}>
          {proximas.map((c) => {
            const vencida = estadoEfectivo(c, hoy) === "vencida";
            return <li key={c.id} className={vencida ? p.textoVencida : undefined}>{c.nombre}, {montoPorPagar(c)}. {vencida ? "Vencida. " : ""}{textoVencimiento(c, hoy)}</li>;
          })}
        </ul>
      ) : <p className={s.aMano}>Todo está pagado</p>}
    </section>
  );
}
