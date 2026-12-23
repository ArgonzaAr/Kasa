"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { buscar } from "@kasa/compartido/datos";
import {
  BUSQUEDA, fechaDeGasto, hayResultados, nombreVisibilidadNota, SIN_RESULTADOS, textoDeGasto, textoFechaResultado,
  textoParaBuscar, textoSinResultados, tituloResultadoNota, type ResultadosBusqueda,
} from "@kasa/compartido/dominio";
import { supabase } from "@/lib/supabase";
import { Icono } from "./Icono";
import s from "./buscador.module.css";

/** Un resultado tal como se muestra y a dónde lleva. */
interface Opcion {
  id: string;
  ruta: string;
  texto: string;
  detalle: string;
}

interface Grupo {
  titulo: string;
  opciones: Opcion[];
}

function gruposDe(r: ResultadosBusqueda, hoy: Date): Grupo[] {
  const grupos: Grupo[] = [
    { titulo: "Notas", opciones: r.notas.map((n) => ({ id: `nota-${n.id}`, ruta: `/notas/${n.id}`, texto: tituloResultadoNota(n), detalle: nombreVisibilidadNota[n.visibilidad] })) },
    { titulo: "Eventos", opciones: r.eventos.map((e) => ({ id: `evento-${e.id}`, ruta: `/calendario/${e.id}`, texto: e.titulo, detalle: textoFechaResultado(e, hoy) })) },
    { titulo: "Gastos", opciones: r.gastos.map((g) => ({ id: `gasto-${g.id}`, ruta: `/finanzas/${g.id}`, texto: textoDeGasto(g, g.categoria), detalle: fechaDeGasto(g.fecha, hoy) })) },
  ];
  return grupos.filter((g) => g.opciones.length > 0);
}

/** La última respuesta: con qué texto se buscó y qué regresó. */
type Respuesta = { texto: string; resultados: ResultadosBusqueda; error?: undefined } | { texto: string; error: string; resultados?: undefined };

/**
 * Buscador del encabezado del portal (SPEC 22): notas, eventos y gastos con lo que cada quien
 * puede ver (lo decide la base). Es un combobox: flechas para recorrer, Enter para abrir,
 * Escape para cerrar el panel o, si ya está cerrado, borrar lo escrito.
 */
export function Buscador() {
  const router = useRouter();
  const id = useId();
  const idPanel = `${id}-resultados`;
  const [texto, setTexto] = useState("");
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState(-1);
  const vuelta = useRef(0);

  const buscado = textoParaBuscar(texto);
  // Con una pausa al escribir; una respuesta que llega tarde no pisa a la más nueva.
  useEffect(() => {
    const n = ++vuelta.current;
    if (!buscado) return;
    const espera = setTimeout(() => {
      const llegar = (r: Respuesta) => {
        if (n !== vuelta.current) return;
        setRespuesta(r);
        setElegido(-1);
      };
      buscar(supabase(), buscado).then(
        (resultados) => llegar({ texto: buscado, resultados }),
        (e: unknown) => llegar({ texto: buscado, error: e instanceof Error ? e.message : "No pudimos buscar." }),
      );
    }, BUSQUEDA.pausaMs);
    return () => clearTimeout(espera);
  }, [buscado]);

  // Mientras llega la respuesta nueva se quedan a la vista los resultados de antes.
  const alDia = respuesta !== null && respuesta.texto === buscado;
  const resultados = buscado && respuesta?.resultados ? respuesta.resultados : SIN_RESULTADOS;
  const grupos = gruposDe(resultados, new Date());
  const opciones = grupos.flatMap((g) => g.opciones);
  const visible = abierto && buscado !== null;
  const actual = visible && elegido >= 0 && elegido < opciones.length ? opciones[elegido] : null;
  const idOpcion = (o: Opcion) => `${id}-${o.id}`;

  function borrar() {
    setTexto("");
    setRespuesta(null);
  }

  function abrir(o: Opcion) {
    borrar();
    setAbierto(false);
    router.push(o.ruta);
  }

  function alTeclear(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAbierto(true);
      if (!opciones.length) return;
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setElegido((i) => (i < 0 ? (paso > 0 ? 0 : opciones.length - 1) : (i + paso + opciones.length) % opciones.length));
    } else if (e.key === "Enter") {
      if (actual) {
        e.preventDefault();
        abrir(actual);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (visible) setAbierto(false);
      else borrar();
    }
  }

  let mensaje: string | null = null;
  if (alDia && respuesta.error) mensaje = respuesta.error;
  else if (alDia && !hayResultados(resultados)) mensaje = textoSinResultados(respuesta.texto);
  else if (!opciones.length) mensaje = "Buscando…";
  const aviso = !visible ? "" : mensaje ?? (opciones.length === 1 ? "1 resultado" : `${opciones.length} resultados`);
  const error = alDia && Boolean(respuesta.error);

  return (
    <div className={s.buscador}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAbierto(false); }}>
      <div className={s.campo}>
        <Icono nombre="buscar" tamano={18} />
        <input
          type="text"
          role="combobox"
          className={s.entrada}
          aria-label="Buscar notas, eventos y gastos"
          placeholder="Buscar notas, eventos y gastos"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={idPanel}
          aria-activedescendant={actual ? idOpcion(actual) : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={BUSQUEDA.maximo}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            // Al borrar lo escrito, no regresan los resultados de antes.
            if (!textoParaBuscar(e.target.value)) setRespuesta(null);
            setAbierto(true);
            setElegido(-1);
          }}
          onFocus={() => setAbierto(true)}
          onKeyDown={alTeclear}
        />
      </div>
      <div className={s.oculto} role="status" aria-live="polite">{aviso}</div>
      <div className={s.panel} hidden={!visible}>
        <div id={idPanel} role="listbox" aria-label="Resultados de la búsqueda" className={s.lista}>
          {grupos.map((g) => (
            <div key={g.titulo} role="group" aria-labelledby={`${id}-${g.titulo}`} className={s.grupo}>
              <div id={`${id}-${g.titulo}`} role="presentation" className={s.grupoTitulo}>{g.titulo}</div>
              {g.opciones.map((o) => (
                <div key={o.id} id={idOpcion(o)} role="option" aria-selected={actual === o} className={s.opcion}
                  // Sin perder el foco del campo, para que el panel no se cierre antes del clic.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => setElegido(opciones.indexOf(o))}
                  onClick={() => abrir(o)}>
                  <span className={s.texto}>{o.texto}</span>
                  <span className={s.detalle}>{o.detalle}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
        {mensaje ? <p className={error ? s.error : s.mensaje}>{mensaje}</p> : null}
      </div>
    </div>
  );
}
