"use client";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  LIMITES_NOTA,
  ayudaVisibilidad,
  cambiarTipo,
  nombreVisibilidadNota,
  nuevoIdCasilla,
  validarBorrador,
  type BorradorNota,
  type Casilla,
  type TipoNota,
  type Visibilidad,
} from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { Segmentado } from "@/componentes/Opciones";
import { Icono } from "@/componentes/Icono";
import n from "./notas.module.css";

interface Props {
  inicial: BorradorNota;
  /** Solo el dueño (o quien la crea) elige si es Familiar o Personal. */
  puedeCambiarVisibilidad: boolean;
  textoGuardar: string;
  alGuardar: (b: BorradorNota) => Promise<void>;
  alCancelar: () => void;
  /** Aviso de que alguien más cambió o borró la nota mientras se editaba. */
  aviso?: React.ReactNode;
}

/**
 * Formulario de una nota (nueva o editada): título, texto o casillas, Familiar o
 * Personal y fijar. Si guardar falla, lo escrito se queda en pantalla.
 */
export function EditorNota({ inicial, puedeCambiarVisibilidad, textoGuardar, alGuardar, alCancelar, aviso }: Props) {
  const [b, setB] = useState<BorradorNota>(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const lista = useRef<HTMLUListElement>(null);

  const cambiar = (c: Partial<BorradorNota>) => setB((x) => ({ ...x, ...c }));
  const casillas = b.contenido.tipo === "casillas" ? b.contenido.casillas : [];
  const ponerCasillas = (cs: Casilla[]) => cambiar({ contenido: { tipo: "casillas", casillas: cs } });

  function enfocarCasilla(i: number) {
    requestAnimationFrame(() => lista.current?.querySelectorAll<HTMLInputElement>("input[type=text]")[i]?.focus());
  }
  function agregarCasilla(despuesDe = casillas.length - 1) {
    if (casillas.length >= LIMITES_NOTA.casillas) return;
    const nuevas = [...casillas];
    nuevas.splice(despuesDe + 1, 0, { id: nuevoIdCasilla(), texto: "", hecha: false });
    ponerCasillas(nuevas);
    enfocarCasilla(despuesDe + 1);
  }
  function teclaEnCasilla(ev: KeyboardEvent<HTMLInputElement>, i: number) {
    if (ev.key === "Enter") {
      ev.preventDefault();
      agregarCasilla(i);
    } else if (ev.key === "Backspace" && !casillas[i].texto && casillas.length > 1) {
      ev.preventDefault();
      ponerCasillas(casillas.filter((_, j) => j !== i));
      enfocarCasilla(Math.max(0, i - 1));
    }
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const problema = validarBorrador(b);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(b);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      // Con cacheComponents la página queda oculta (no se desmonta): el botón no debe
      // quedarse en "Un momento…" para la próxima vez que se abra.
      setGuardando(false);
    }
  }

  return (
    <form className={estilos.campos} onSubmit={guardar} noValidate>
      {aviso}
      <Campo etiqueta="Título" value={b.titulo} maxLength={LIMITES_NOTA.titulo} placeholder="Por ejemplo: Clave del wifi"
        onChange={(e) => cambiar({ titulo: e.target.value })} />

      <div className={estilos.campo}>
        <span className={estilos.etiqueta} id="tipo-nota">Tipo de nota</span>
        <Segmentado<TipoNota> etiqueta="Tipo de nota" valor={b.contenido.tipo}
          opciones={[{ valor: "texto", texto: "Texto" }, { valor: "casillas", texto: "Casillas" }]}
          alCambiar={(t) => {
            const contenido = cambiarTipo(b.contenido, t);
            cambiar({ contenido });
            if (contenido.tipo === "casillas" && contenido.casillas.length === 0) {
              cambiar({ contenido: { tipo: "casillas", casillas: [{ id: nuevoIdCasilla(), texto: "", hecha: false }] } });
            }
          }} />
      </div>

      {b.contenido.tipo === "texto" ? (
        <div className={estilos.campo}>
          <label htmlFor="texto-nota" className={estilos.etiqueta}>Nota</label>
          <textarea id="texto-nota" className={n.area} value={b.contenido.texto} maxLength={LIMITES_NOTA.texto}
            placeholder="Escribe aquí" onChange={(e) => cambiar({ contenido: { tipo: "texto", texto: e.target.value } })} />
        </div>
      ) : (
        <fieldset className={estilos.campo} style={{ border: 0 }}>
          <legend className={estilos.etiqueta} style={{ marginBottom: 6 }}>Casillas</legend>
          <ul ref={lista} className={n.casillas}>
            {casillas.map((c, i) => (
              <li key={c.id} className={n.filaCasilla}>
                <input type="checkbox" checked={c.hecha} aria-label={`Hecha: ${c.texto || `casilla ${i + 1}`}`}
                  onChange={(e) => ponerCasillas(casillas.map((x) => (x.id === c.id ? { ...x, hecha: e.target.checked } : x)))} />
                <input type="text" className={n.entradaCasilla} value={c.texto} maxLength={LIMITES_NOTA.casilla}
                  aria-label={`Casilla ${i + 1}`} placeholder="Algo por hacer o comprar"
                  onChange={(e) => ponerCasillas(casillas.map((x) => (x.id === c.id ? { ...x, texto: e.target.value } : x)))}
                  onKeyDown={(e) => teclaEnCasilla(e, i)} />
                <button type="button" className={n.quitar} aria-label={`Quitar casilla ${i + 1}`}
                  onClick={() => ponerCasillas(casillas.filter((x) => x.id !== c.id))}>
                  <Icono nombre="cerrar" tamano={20} />
                </button>
              </li>
            ))}
          </ul>
          {casillas.length < LIMITES_NOTA.casillas ? (
            <button type="button" className={n.agregarCasilla} onClick={() => agregarCasilla()}>+ Agregar casilla</button>
          ) : <span className={estilos.ayuda}>Llegaste al máximo de {LIMITES_NOTA.casillas} casillas.</span>}
        </fieldset>
      )}

      <div className={estilos.campo}>
        <span className={estilos.etiqueta}>Quién la ve</span>
        {puedeCambiarVisibilidad ? (
          <Segmentado<Visibilidad> etiqueta="Quién la ve" valor={b.visibilidad}
            opciones={[{ valor: "familiar", texto: nombreVisibilidadNota.familiar }, { valor: "personal", texto: nombreVisibilidadNota.personal }]}
            alCambiar={(v) => cambiar({ visibilidad: v })} />
        ) : null}
        <span className={estilos.ayuda}>
          {puedeCambiarVisibilidad ? ayudaVisibilidad[b.visibilidad]
            : `${nombreVisibilidadNota[b.visibilidad]}: ${ayudaVisibilidad[b.visibilidad]} Solo quien la escribió puede cambiarlo.`}
        </span>
      </div>

      <label className={n.interruptor}>
        <input type="checkbox" checked={b.fijada} onChange={(e) => cambiar({ fijada: e.target.checked })} />
        Fijar arriba
      </label>

      <AvisoError mensaje={error} />
      <div className={estilos.acciones}>
        <Boton type="submit" cargando={guardando}>{textoGuardar}</Boton>
        <Boton type="button" secundario onClick={alCancelar} disabled={guardando}>Cancelar</Boton>
      </div>
    </form>
  );
}
