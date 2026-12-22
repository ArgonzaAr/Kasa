"use client";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { accionesParaRol, type ClaveAccion } from "@kasa/compartido/navegacion";
import {
  AVISO_NOTA_RAPIDA, HORAS_RAPIDAS, avisoArticuloRapido, avisoEventoRapido, avisoGastoRapido, ayudaGastoRapido, claveDia, diasRapidos,
  esAdulto, eventoRapido, gastoRapidoDeLaCasa, gastoRapidoMio, ordenarListasRapidas, type Categoria, type Rol,
} from "@kasa/compartido/dominio";
import {
  agregarArticulo, crearEvento, crearGasto, crearMovimiento, crearNota, listarCategorias, listarIntegrantes, listarListas, nuevoId,
  ponerParticipantes, type Integrante, type ResumenLista,
} from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { Esqueleto, BannerError } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { supabase } from "@/lib/supabase";
import { accionesAgregar } from "./acciones";
import s from "./navegacion.module.css";

export type Paso = "menu" | "evento" | "lista" | "nota" | "gasto";

export const TITULOS: Record<Paso, string> = {
  menu: "Agregar", evento: "Nuevo evento", lista: "Artículo de lista", nota: "Nueva nota", gasto: "Nuevo gasto",
};

/** Lo que se lleva al lugar completo con Más opciones. */
const COMPLETO: Record<Exclude<Paso, "menu">, string> = { evento: "/calendario/nuevo", lista: "/listas", nota: "/notas/nueva", gasto: "/finanzas/nuevo" };

const ESTILO_MOSAICO: Partial<Record<ClaveAccion, string>> = { evento: s.mosaicoMarca, lista: s.mosaicoClaro, nota: s.mosaicoClaro, gasto: s.mosaicoTinta };

interface Datos { categorias: Categoria[]; integrantes: Integrante[]; listas: ResumenLista[] }

/**
 * Contenido del diálogo Agregar (SPEC 15, prototipo): el mosaico de Evento, Artículo de
 * lista, Nota y Gasto, que se llenan ahí mismo, y debajo Por pagar y Nueva lista.
 */
export function AgregarRapido({ paso, alPaso, yo, familiaId, rol, alCerrar, alGuardar }: {
  paso: Paso; alPaso: (p: Paso) => void; yo: string; familiaId: string; rol: Rol; alCerrar: () => void; alGuardar: (aviso: string) => void;
}) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (paso === "menu" || datos) return;
    let vivo = true;
    Promise.all([listarCategorias(supabase(), familiaId), listarIntegrantes(supabase(), familiaId), listarListas(supabase())])
      .then(([categorias, integrantes, listas]) => vivo && setDatos({ categorias, integrantes, listas }), (e) => vivo && setError((e as Error).message));
    return () => {
      vivo = false;
    };
  }, [paso, datos, familiaId, vuelta]);

  if (paso === "menu") {
    const acciones = accionesParaRol(accionesAgregar, esAdulto(rol));
    return (
      <div className={s.mosaicoCaja}>
        <div className={s.mosaico}>
          {acciones.filter((a) => a.rapida).map((a) => (
            <button key={a.clave} type="button" className={`${s.mosaicoBoton} ${ESTILO_MOSAICO[a.clave] ?? ""}`} onClick={() => alPaso(a.clave as Paso)}>
              <Icono nombre={a.icono} tamano={28} />
              <span>{a.nombre}</span>
            </button>
          ))}
        </div>
        <ul className={s.otras}>
          {acciones.filter((a) => !a.rapida).map((a) => (
            <li key={a.clave}>
              <Link href={a.ruta} className={s.accion} onClick={alCerrar}>
                <span className={s.accionIcono}><Icono nombre={a.icono} /></span>
                <span className={s.accionTexto}>
                  <span className={s.accionNombre}>{a.nombre}</span>
                  <span className={s.accionDetalle}>{a.descripcion}</span>
                </span>
                <Icono nombre="siguiente" tamano={20} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (!datos) {
    return error ? <BannerError mensaje={error} alReintentar={() => { setError(null); setVuelta((v) => v + 1); }} /> : <Esqueleto filas={3} etiqueta="Cargando" />;
  }
  const comunes = { yo, familiaId, rol, datos, alGuardar };
  const pie = (
    <div className={s.pieRapido}>
      <button type="button" className={estilos.enlace} onClick={() => alPaso("menu")}>‹ Otra cosa</button>
      <Link className={estilos.enlace} href={COMPLETO[paso]} onClick={alCerrar}>Más opciones</Link>
    </div>
  );
  return (
    <>
      {paso === "gasto" ? <GastoRapido {...comunes} /> : paso === "evento" ? <EventoRapido {...comunes} /> : paso === "lista" ? <ArticuloRapido {...comunes} /> : <NotaRapida {...comunes} />}
      {pie}
    </>
  );
}

interface PropsForm { yo: string; familiaId: string; rol: Rol; datos: Datos; alGuardar: (aviso: string) => void }

/** Chips de una sola opción; la activa se anuncia con aria-pressed y lleva ✓. */
function Chips<T extends string>({ etiqueta, opciones, valor, alCambiar }: { etiqueta: string; opciones: { valor: T; texto: string }[]; valor: T; alCambiar: (v: T) => void }) {
  const id = useId();
  return (
    <div className={estilos.campo}>
      <span id={id} className={estilos.etiqueta}>{etiqueta}</span>
      <div className={s.chips} role="group" aria-labelledby={id}>
        {opciones.map((o) => (
          <button key={o.valor} type="button" className={s.chip} aria-pressed={o.valor === valor} onClick={() => alCambiar(o.valor)}>
            {o.valor === valor ? "✓ " : ""}{o.texto}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Varios a la vez (Quién va). */
function ChipsVarios({ etiqueta, opciones, valores, alCambiar }: { etiqueta: string; opciones: { valor: string; texto: string }[]; valores: string[]; alCambiar: (v: string[]) => void }) {
  const id = useId();
  return (
    <div className={estilos.campo}>
      <span id={id} className={estilos.etiqueta}>{etiqueta}</span>
      <div className={s.chips} role="group" aria-labelledby={id}>
        {opciones.map((o) => {
          const activo = valores.includes(o.valor);
          return (
            <button key={o.valor} type="button" className={s.chip} aria-pressed={activo}
              onClick={() => alCambiar(activo ? valores.filter((v) => v !== o.valor) : [...valores, o.valor])}>
              {activo ? "✓ " : ""}{o.texto}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Formulario({ alEnviar, texto, children }: { alEnviar: () => Promise<void>; texto: string; children: ReactNode }) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      await alEnviar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <form className={estilos.campos} onSubmit={enviar} noValidate>
      {children}
      <AvisoError mensaje={error} />
      <Boton type="submit" cargando={guardando}>{texto}</Boton>
    </form>
  );
}

function GastoRapido({ yo, familiaId, rol, datos, alGuardar }: PropsForm) {
  const adulto = esAdulto(rol);
  const [id] = useState(nuevoId);
  const [monto, setMonto] = useState("");
  const [enQue, setEnQue] = useState("");
  const [categoriaId, setCategoriaId] = useState(datos.categorias.find((c) => c.nombre === "Otros")?.id ?? datos.categorias[0]?.id ?? "");
  const [mio, setMio] = useState(false);
  const [pagoId, setPagoId] = useState(yo);
  const adultos = datos.integrantes.filter((i) => esAdulto(i.rol));
  return (
    <Formulario texto="Guardar gasto" alEnviar={async () => {
      const hoy = claveDia(new Date());
      if (mio) {
        await crearMovimiento(supabase(), { id, usuarioId: yo, hoy, borrador: gastoRapidoMio({ hoy, monto, enQue, categoria: datos.categorias.find((c) => c.id === categoriaId) }) });
      } else {
        await crearGasto(supabase(), { id, familiaId, hoy, borrador: gastoRapidoDeLaCasa({ yo, rol, categorias: datos.categorias, hoy, monto, enQue, categoriaId: categoriaId || null, pagoId }) });
      }
      alGuardar(avisoGastoRapido(monto));
    }}>
      <Campo etiqueta="Cuánto fue" inputMode="decimal" autoComplete="off" placeholder="$0.00" className={s.montoGrande} value={monto} onChange={(e) => setMonto(e.target.value)} />
      <Campo etiqueta="En qué" autoComplete="off" placeholder="Por ejemplo, Tortillas" maxLength={200} value={enQue} onChange={(e) => setEnQue(e.target.value)} />
      <Chips etiqueta="Categoría" valor={categoriaId} alCambiar={setCategoriaId} opciones={datos.categorias.map((c) => ({ valor: c.id, texto: c.nombre }))} />
      {adulto ? (
        <div className={estilos.segmentado} role="group" aria-label="De quién es">
          <button type="button" className={estilos.segmento} aria-pressed={!mio} onClick={() => setMio(false)}>De la casa</button>
          <button type="button" className={estilos.segmento} aria-pressed={mio} onClick={() => setMio(true)}>Mío</button>
        </div>
      ) : null}
      {adulto && !mio ? (
        <Chips etiqueta="Quién pagó" valor={pagoId} alCambiar={setPagoId} opciones={adultos.map((i) => ({ valor: i.id, texto: i.id === yo ? "Yo" : i.nombre }))} />
      ) : null}
      {adulto ? <p className={estilos.ayuda}>{ayudaGastoRapido(mio)}</p> : null}
    </Formulario>
  );
}

function EventoRapido({ yo, familiaId, datos, alGuardar }: PropsForm) {
  const [titulo, setTitulo] = useState("");
  const dias = diasRapidos(new Date());
  const [dia, setDia] = useState(dias[0]!.clave);
  const [hora, setHora] = useState("todo");
  const [van, setVan] = useState<string[]>([yo]);
  return (
    <Formulario texto="Guardar en el calendario" alEnviar={async () => {
      const { evento } = await crearEvento(supabase(), { usuarioId: yo, familiaId, borrador: eventoRapido({ titulo, dia, hora }) });
      await ponerParticipantes(supabase(), evento.id, van);
      alGuardar(avisoEventoRapido(dia));
    }}>
      <Campo etiqueta="Qué es" autoComplete="off" placeholder="Por ejemplo, Cita con el pediatra" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      <Chips etiqueta="Cuándo" valor={dia} alCambiar={setDia} opciones={dias.map((d) => ({ valor: d.clave, texto: d.texto }))} />
      <Chips etiqueta="A qué hora" valor={hora} alCambiar={setHora} opciones={HORAS_RAPIDAS.map((h) => ({ valor: h.clave, texto: h.texto }))} />
      <ChipsVarios etiqueta="Quién va" valores={van} alCambiar={setVan} opciones={datos.integrantes.map((i) => ({ valor: i.id, texto: i.id === yo ? "Yo" : i.nombre }))} />
    </Formulario>
  );
}

function ArticuloRapido({ datos, alGuardar }: PropsForm) {
  const listas = ordenarListasRapidas(datos.listas);
  const [listaId, setListaId] = useState(listas[0]?.id ?? "");
  const [texto, setTexto] = useState("");
  if (listas.length === 0) return <p className={estilos.ayuda}>Todavía no hay listas. Crea una con Nueva lista.</p>;
  return (
    <Formulario texto="Agregar a la lista" alEnviar={async () => {
      await agregarArticulo(supabase(), listaId, { texto });
      alGuardar(avisoArticuloRapido(texto, listas.find((l) => l.id === listaId)?.nombre ?? "la lista"));
    }}>
      <Chips etiqueta="En qué lista" valor={listaId} alCambiar={setListaId} opciones={listas.map((l) => ({ valor: l.id, texto: l.nombre }))} />
      <Campo etiqueta="Qué falta" autoComplete="off" placeholder="Por ejemplo, Jamón" maxLength={200} value={texto} onChange={(e) => setTexto(e.target.value)} />
    </Formulario>
  );
}

function NotaRapida({ yo, familiaId, alGuardar }: PropsForm) {
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const idTexto = useId();
  return (
    <Formulario texto="Guardar nota" alEnviar={async () => {
      await crearNota(supabase(), { duenioId: yo, familiaId, borrador: { titulo, contenido: { tipo: "texto", texto }, visibilidad: "familiar", fijada: false } });
      alGuardar(AVISO_NOTA_RAPIDA);
    }}>
      <Campo etiqueta="Título" autoComplete="off" placeholder="Por ejemplo, Ideas para el cumpleaños" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      <div className={estilos.campo}>
        <label htmlFor={idTexto} className={estilos.etiqueta}>Texto</label>
        <textarea id={idTexto} className={`${estilos.entrada} ${s.textoNota}`} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
    </Formulario>
  );
}
