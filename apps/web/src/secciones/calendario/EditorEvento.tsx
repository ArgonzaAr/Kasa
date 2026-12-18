"use client";
import { useId, useState, type FormEvent } from "react";
import {
  ayudaVisibilidadEvento, borradorDeCampos, nombreAnticipacion, nombreTipoEvento, nombreVisibilidadNota,
  type CamposEvento, type Visibilidad,
} from "@kasa/compartido/dominio";
import {
  ANTICIPACIONES, LARGO_TITULO_EVENTO, validarEvento, type Anticipacion, type BorradorEvento, type TipoEvento,
} from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { Segmentado } from "@/componentes/Opciones";
import c from "./calendario.module.css";

interface Props {
  inicial: CamposEvento;
  /** Solo el dueño (o quien lo crea) elige si es Familiar o Personal. */
  puedeCambiarVisibilidad: boolean;
  textoGuardar: string;
  alGuardar: (b: BorradorEvento) => Promise<void>;
  alCancelar: () => void;
  /** Aviso de que alguien más cambió o borró el evento mientras se editaba. */
  aviso?: React.ReactNode;
}

/** Formulario de un evento (nuevo o editado). Si guardar falla, lo escrito se queda en pantalla. */
export function EditorEvento({ inicial, puedeCambiarVisibilidad, textoGuardar, alGuardar, alCancelar, aviso }: Props) {
  const [campos, setCampos] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const idAviso = useId();
  const cambiar = (x: Partial<CamposEvento>) => setCampos((prev) => ({ ...prev, ...x }));

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const borrador = borradorDeCampos(campos);
    const problema = validarEvento(borrador);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(borrador);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className={estilos.campos} onSubmit={guardar} noValidate>
      {aviso}
      <Campo etiqueta="Título" value={campos.titulo} maxLength={LARGO_TITULO_EVENTO} placeholder="Por ejemplo: Cita con el dentista"
        autoComplete="off" onChange={(e) => cambiar({ titulo: e.target.value })} />

      <div className={estilos.campo}>
        <span className={estilos.etiqueta}>Tipo</span>
        <Segmentado<TipoEvento> etiqueta="Tipo" valor={campos.tipo}
          opciones={(["evento", "cita", "cumpleanios"] as const).map((t) => ({ valor: t, texto: nombreTipoEvento[t] }))}
          alCambiar={(tipo) => cambiar(tipo === "cumpleanios" ? { tipo, todoElDia: true } : { tipo })} />
        {campos.tipo === "cumpleanios" ? (
          <span className={estilos.ayuda}>Se repite cada año. Los de tu familia en Kasa ya salen solos, con su fecha de nacimiento.</span>
        ) : null}
      </div>

      <label className={c.interruptor}>
        <input type="checkbox" checked={campos.todoElDia} onChange={(e) => cambiar({ todoElDia: e.target.checked })} />
        Todo el día
      </label>

      <div className={c.cuando}>
        <Campo etiqueta="Empieza" type="date" value={campos.fechaInicio} onChange={(e) => cambiar({ fechaInicio: e.target.value })} />
        {campos.todoElDia ? null : (
          <Campo etiqueta="Hora de inicio" type="time" value={campos.horaInicio} onChange={(e) => cambiar({ horaInicio: e.target.value })} />
        )}
      </div>
      <div className={c.cuando}>
        <Campo etiqueta="Termina (opcional)" type="date" value={campos.fechaFin} onChange={(e) => cambiar({ fechaFin: e.target.value })} />
        {campos.todoElDia ? null : (
          <Campo etiqueta="Hora de fin" type="time" value={campos.horaFin} onChange={(e) => cambiar({ horaFin: e.target.value })} />
        )}
      </div>

      <div className={estilos.campo}>
        <span className={estilos.etiqueta}>Quién lo ve</span>
        {puedeCambiarVisibilidad ? (
          <Segmentado<Visibilidad> etiqueta="Quién lo ve" valor={campos.visibilidad} alCambiar={(visibilidad) => cambiar({ visibilidad })}
            opciones={[{ valor: "familiar", texto: nombreVisibilidadNota.familiar }, { valor: "personal", texto: nombreVisibilidadNota.personal }]} />
        ) : null}
        <span className={estilos.ayuda}>
          {puedeCambiarVisibilidad ? ayudaVisibilidadEvento[campos.visibilidad]
            : `${nombreVisibilidadNota[campos.visibilidad]}: ${ayudaVisibilidadEvento[campos.visibilidad]} Solo quien lo creó puede cambiarlo.`}
        </span>
      </div>

      <div className={estilos.campo}>
        <label htmlFor={idAviso} className={estilos.etiqueta}>Avísame</label>
        <select id={idAviso} className={estilos.entrada} value={campos.anticipacion} aria-describedby={`${idAviso}-ayuda`}
          onChange={(e) => cambiar({ anticipacion: e.target.value as Anticipacion })}>
          {ANTICIPACIONES.map((a) => <option key={a} value={a}>{nombreAnticipacion[a]}</option>)}
        </select>
        <span id={`${idAviso}-ayuda`} className={estilos.ayuda}>Te llega al teléfono como notificación. Puedes apagar los avisos en Perfil, Avisos.</span>
      </div>

      <AvisoError mensaje={error} />
      <div className={estilos.acciones}>
        <Boton type="submit" cargando={guardando}>{textoGuardar}</Boton>
        <Boton type="button" secundario onClick={alCancelar} disabled={guardando}>Cancelar</Boton>
      </div>
    </form>
  );
}
