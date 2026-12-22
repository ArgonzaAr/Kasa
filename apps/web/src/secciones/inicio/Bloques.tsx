import type { ReactNode } from "react";
import { useId } from "react";
import Link from "next/link";
import type { Articulo, Evento, Integrante, Persona, ResumenGastos, ResumenLista } from "@kasa/compartido/datos";
import { dinero, formatear } from "@kasa/compartido/dinero";
import {
  estadoEfectivo, montoPorPagar, resumenParaInicio, textoVencimiento, type CuentaPorPagar,
  eventosDeHoyYManiana, listasActivas, MAXIMO_SUPER_INICIO, quienTieneQueHoy, mesDe, nombreMes, nombreVisibilidadNota, sumarMeses, textoPendientes, ultimasNotas, yaPaso, type Nota,
} from "@kasa/compartido/dominio";
import { Avatar } from "@/componentes/Avatar";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { Fila } from "@/componentes/Opciones";
import { FilaEvento } from "@/secciones/calendario/FilaEvento";
import c from "@/secciones/calendario/calendario.module.css";
import { TarjetaNota } from "@/secciones/notas/TarjetaNota";
import n from "@/secciones/notas/notas.module.css";
import i from "./inicio.module.css";

/**
 * Los bloques de Inicio (RF-11 y RF-29). Cada uno muestra su carga, su vacío y su error por
 * su cuenta: si falla uno, los otros se siguen viendo. Mismos nombres y props que en móvil.
 */

/** Lo que cada bloque recibe de su hook: null mientras carga. */
interface Lectura<T> {
  datos: T | null;
  error: string | null;
  recargar: () => void;
}

/** Aspecto de sección del prototipo (SPEC 16): con borde, con fondo superficie o azul de marca. */
type Variante = "borde" | "superficie" | "marca";
const claseVariante: Record<Variante, string> = { borde: i.bloque, superficie: `${i.bloque} ${i.bloqueSuperficie}`, marca: `${i.bloque} ${i.bloqueMarca}` };

function Bloque({ titulo, ver, variante = "borde", children }:
  { titulo: string; ver?: { texto: string; href: string }; variante?: Variante; children: ReactNode }) {
  const id = useId();
  return (
    <section className={claseVariante[variante]} aria-labelledby={id}>
      <header className={i.bloqueEncabezado}>
        <h2 id={id} className={i.bloqueTitulo}>{titulo}</h2>
        {ver ? <Link className={i.ver} href={ver.href}>{ver.texto}</Link> : null}
      </header>
      {children}
    </section>
  );
}

/** Vacío dentro de un bloque: una frase y una acción. */
function Vacio({ texto, accion }: { texto: string; accion: { texto: string; href: string } }) {
  return (
    <div className={i.vacio}>
      <p>{texto}</p>
      <Link className={i.accion} href={accion.href}>{accion.texto}</Link>
    </div>
  );
}

/** Carga o error del bloque; null cuando ya hay datos para mostrar. */
function estado<T>(l: Lectura<T>, etiqueta: string): ReactNode {
  if (l.datos !== null) return l.error ? <BannerError mensaje={l.error} alReintentar={l.recargar} /> : null;
  return l.error ? <BannerError mensaje={l.error} alReintentar={l.recargar} /> : <Esqueleto filas={2} etiqueta={etiqueta} />;
}

/**
 * Quién tiene qué hoy (SPEC 16): una tarjeta por integrante con lo primero que le toca. Sin
 * integrantes todavía, esqueleto; si la lectura de quién va falla, cuenta quien creó el evento.
 */
export function BloqueQuienes({ integrantes, eventos, participantes, ahora, yo }: {
  integrantes: Integrante[] | null; eventos: Evento[] | null; participantes: Map<string, string[]> | null; ahora: Date; yo: string;
}) {
  const listo = integrantes !== null && eventos !== null && participantes !== null;
  const quienes = listo ? quienTieneQueHoy({ integrantes, eventosHoy: eventosDeHoyYManiana(eventos, ahora).hoy, participantes, ahora, yo }) : [];
  const porId = new Map((integrantes ?? []).map((x) => [x.id, x]));
  return (
    <Bloque titulo="Quién tiene qué hoy" variante="superficie">
      {listo ? (
        <ul className={i.quienes}>
          {quienes.map((q) => {
            const x = porId.get(q.id);
            return (
              <li key={q.id} className={i.quien}>
                <Avatar nombre={x?.nombre ?? q.nombre} color={x?.color ?? null} fotoRuta={x?.fotoRuta} tamano={40} />
                <span className={i.quienNombre}>{q.nombre}</span>
                <span className={i.quienTexto}>{q.texto}</span>
              </li>
            );
          })}
        </ul>
      ) : <Esqueleto filas={1} etiqueta="Cargando quién tiene qué hoy" />}
    </Bloque>
  );
}

export function BloqueCalendario({ lectura, ahora, yo, personas }:
  { lectura: Lectura<Evento[]>; ahora: Date; yo: string; personas: Map<string, Persona> }) {
  const { hoy, maniana } = eventosDeHoyYManiana(lectura.datos ?? [], ahora);
  return (
    <Bloque titulo="Hoy y mañana" ver={{ texto: "Abrir calendario", href: "/calendario" }}>
      {estado(lectura, "Cargando el calendario")}
      {lectura.datos === null ? null : hoy.length === 0 && maniana.length === 0 ? (
        <Vacio texto="Nada en el calendario hoy ni mañana." accion={{ texto: "Agregar evento", href: "/calendario/nuevo" }} />
      ) : (
        <>
          <section className={i.dia} aria-label="Hoy">
            <h3 className={i.diaTitulo}>Hoy</h3>
            {hoy.length ? (
              <ol className={`${c.lista} ${i.lineaDeTiempo}`}>
                {hoy.map((e) => <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} paso={yaPaso(e, ahora)} />)}
              </ol>
            ) : <p className={i.nada}>Nada para hoy.</p>}
          </section>
          <section className={i.recuadro} aria-label="Mañana">
            <h3 className={i.diaTitulo}>Mañana</h3>
            {maniana.length ? (
              <ul className={c.lista}>
                {maniana.map((e) => <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} />)}
              </ul>
            ) : <p className={i.nada}>Nada para mañana.</p>}
          </section>
        </>
      )}
    </Bloque>
  );
}

/** "Familiar. 3 pendientes. Total: $101.00" */
function detalleLista(l: ResumenLista): string {
  const partes = [nombreVisibilidadNota[l.visibilidad], textoPendientes(l.pendientes)];
  if (l.totalCentavos > 0) partes.push(`Total: ${formatear(dinero(l.totalCentavos))}`);
  return partes.join(". ");
}

export function BloqueListas({ lectura }: { lectura: Lectura<ResumenLista[]> }) {
  const activas = listasActivas(lectura.datos ?? []);
  return (
    <Bloque titulo="Listas activas" ver={{ texto: "Ver todas", href: "/listas" }}>
      {estado(lectura, "Cargando listas")}
      {lectura.datos === null ? null : activas.length === 0 ? (
        <Vacio texto="Todo hecho en tus listas." accion={{ texto: "Ver listas", href: "/listas" }} />
      ) : (
        <ul className={i.filas}>
          {activas.map((l) => (
            <li key={l.id}>
              <Fila href={`/listas/${l.id}`} titulo={l.nombre} detalle={detalleLista(l)}>
                <Icono nombre="siguiente" tamano={20} />
              </Fila>
            </li>
          ))}
        </ul>
      )}
    </Bloque>
  );
}

export function BloqueNotas({ lectura, yo, nombres }: { lectura: Lectura<Nota[]>; yo: string; nombres: Map<string, string> }) {
  const notas = ultimasNotas(lectura.datos ?? []);
  return (
    <Bloque titulo="Notas" ver={{ texto: "Ver notas", href: "/notas" }}>
      {estado(lectura, "Cargando notas")}
      {lectura.datos === null ? null : notas.length === 0 ? (
        <Vacio texto="Todavía no hay notas." accion={{ texto: "Nueva nota", href: "/notas/nueva" }} />
      ) : (
        <ul className={`${n.tarjetas} ${i.notas}`}>
          {notas.map((x) => <TarjetaNota key={x.id} nota={x} yo={yo} nombres={nombres} />)}
        </ul>
      )}
    </Bloque>
  );
}

/** Lo gastado del 1 a hoy y el mes anterior completo (RF-29). Solo para adultos. */
export function BloqueFinanzas({ lectura, hoy }: { lectura: Lectura<ResumenGastos>; hoy: string }) {
  const r = lectura.datos;
  const mes = mesDe(hoy);
  return (
    <Bloque titulo="Finanzas" ver={{ texto: "Ver finanzas", href: "/finanzas" }}>
      {estado(lectura, "Cargando los gastos")}
      {r === null ? null : r.totalCentavos === 0 && r.anteriorCentavos === 0 ? (
        <Vacio texto="Todavía no hay gastos este mes." accion={{ texto: "Registrar gasto", href: "/finanzas/nuevo" }} />
      ) : (
        <Link className={i.gastos} href="/finanzas">
          <span className={i.gastosMes}>{nombreMes(mes)}: {formatear(dinero(r.totalCentavos))}</span>
          <span className={i.nada}>{nombreMes(sumarMeses(mes, -1))} completo: {formatear(dinero(r.anteriorCentavos))}</span>
        </Link>
      )}
    </Bloque>
  );
}

/**
 * Por pagar (RF-11, SPEC 11 y 16), solo adultos: tarjeta azul con lo vencido y lo que vence en
 * 7 días, hasta 5. Sin nada, no se muestra. Vencida se dice con la palabra, no solo en color.
 */
export function BloquePorPagar({ lectura, hoy }: { lectura: Lectura<CuentaPorPagar[]>; hoy: string }) {
  const r = lectura.datos ? resumenParaInicio(lectura.datos, hoy) : null;
  if (r && r.visibles.length === 0 && !lectura.error) return null;
  return (
    <Bloque titulo="Por pagar" variante="marca">
      {estado(lectura, "Cargando lo que hay por pagar")}
      {r ? (
        <ul className={i.pagos}>
          {r.visibles.map((c) => {
            const vencida = estadoEfectivo(c, hoy) === "vencida";
            return (
              <li key={c.id}>
                <Link className={i.pago} href={`/finanzas/por-pagar/${c.id}`}>
                  <span className={i.pagoNombre}>
                    {c.nombre}
                    <span className={i.pagoDetalle}>{`${vencida ? "Vencida. " : ""}${textoVencimiento(c, hoy)}`}</span>
                  </span>
                  <span className={i.pagoMonto}>{montoPorPagar(c)}</span>
                </Link>
              </li>
            );
          })}
          {r.mas ? <li className={i.nada}>y {r.mas} más</li> : null}
        </ul>
      ) : null}
      <Link className={i.botonBlanco} href="/finanzas/por-pagar">Ver las finanzas de la casa</Link>
    </Bloque>
  );
}

/**
 * Falta del súper (SPEC 16): lo pendiente de la primera lista de Compras de la familia, como
 * etiquetas (hasta 8 y "y N más"). Sin esa lista, no se muestra.
 */
export function BloqueSuper({ lista, lectura }: { lista: ResumenLista | null; lectura: Lectura<Articulo[]> }) {
  if (!lista) return null;
  const pendientes = (lectura.datos ?? []).filter((a) => !a.hecho);
  const visibles = pendientes.slice(0, MAXIMO_SUPER_INICIO);
  const mas = pendientes.length - visibles.length;
  return (
    <Bloque titulo="Falta del súper" ver={{ texto: "Abrir lista", href: `/listas/${lista.id}` }}>
      {estado(lectura, "Cargando la lista del súper")}
      {lectura.datos === null ? null : pendientes.length === 0 ? (
        <p className={i.nada}>Ya está todo comprado.</p>
      ) : (
        <ul className={i.etiquetas} aria-label={`Falta en ${lista.nombre}`}>
          {visibles.map((a) => <li key={a.id} className={i.etiqueta}>{a.texto}</li>)}
          {mas > 0 ? <li className={`${i.etiqueta} ${i.etiquetaMas}`}>y {mas} más</li> : null}
        </ul>
      )}
    </Bloque>
  );
}
