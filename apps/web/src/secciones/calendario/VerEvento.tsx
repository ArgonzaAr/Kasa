"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  camposDeBorrador, nombreAnticipacion, nombreTipoEvento, nombreVisibilidadNota, puedeCambiarVisibilidad, textoFechaEvento, textoHorario, type Rol,
} from "@kasa/compartido/dominio";
import { borradorDeEvento, borrarEvento, crearEvento, editarEvento, puedeEditarEvento, type BorradorEvento } from "@kasa/compartido/datos";
import { AvisoError, Boton, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { avisoGuardado, dejarAviso, useEvento, useHoy, usePersonas, type EventoAbierto } from "./datos";
import { EditorEvento } from "./EditorEvento";
import { fondoDe } from "./FilaEvento";
import c from "./calendario.module.css";

/** Un evento, en vivo; Editar y Borrar si se puede. */
export function VerEvento() {
  const { id } = useParams<{ id: string }>();
  const { sesion, familia } = useCuenta();
  if (!familia || !sesion) return null;
  return <Contenido key={id} id={id} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} />;
}

function Contenido({ id, yo, familiaId, rol }: { id: string; yo: string; familiaId: string; rol: Rol }) {
  const router = useRouter();
  const hoy = useHoy();
  const personas = usePersonas(familiaId);
  const { abierto, error, recargar } = useEvento(id, yo);
  // Versión con la que se empezó a editar; si cambia o se borra mientras tanto, se avisa.
  const [editando, setEditando] = useState<EventoAbierto | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  if (editando) {
    const borrado = abierto === null;
    const version = JSON.stringify(editando.evento);
    const cambio = abierto && JSON.stringify(abierto.evento) !== version;
    const aviso = borrado ? (
      <div className={c.cambioRemoto} role="status">Alguien borró este evento mientras lo editabas. Si guardas, se guarda como uno nuevo.</div>
    ) : cambio ? (
      <div className={c.cambioRemoto} role="status">
        <span>Alguien cambió este evento mientras lo editabas. Si guardas, se queda tu versión.</span>
        <button type="button" className={c.enlace} onClick={() => setEditando(abierto)}>Ver la versión nueva</button>
      </div>
    ) : null;

    async function guardar(borrador: BorradorEvento) {
      const datos = { usuarioId: yo, familiaId, borrador };
      const r = borrado ? await crearEvento(supabase(), datos) : await editarEvento(supabase(), editando!.evento, datos);
      dejarAviso(avisoGuardado(r.recordatorioGuardado));
      // La página queda oculta (cacheComponents): al volver a abrirla se ve el evento, no el formulario.
      setEditando(null);
      router.push("/calendario");
    }

    return (
      <div className={c.angosta}>
        <h1 className={c.titulo}>Editar evento</h1>
        <EditorEvento key={version} inicial={camposDeBorrador(borradorDeEvento(editando.evento, editando.anticipacion))} textoGuardar="Guardar cambios"
          puedeCambiarVisibilidad={borrado || puedeCambiarVisibilidad(editando.evento, yo)}
          alGuardar={guardar} alCancelar={() => setEditando(null)} aviso={aviso} />
      </div>
    );
  }

  if (abierto === undefined) {
    return (
      <div className={c.angosta}>
        {error ? <BannerError mensaje={error} alReintentar={recargar} /> : <Esqueleto filas={2} etiqueta="Cargando el evento" />}
      </div>
    );
  }

  if (!abierto) {
    return (
      <div className={c.angosta}>
        <Link className={c.regresar} href="/calendario">‹ Calendario</Link>
        <EstadoVacio icono="calendario" titulo="Este evento ya no está"
          texto="Se borró o no lo puedes ver. Los eventos personales solo los ve quien los creó."
          accion={{ texto: "Ir al calendario", href: "/calendario" }} />
      </div>
    );
  }

  const { evento, anticipacion } = abierto;
  const quien = evento.duenioId === yo ? "Tú" : personas.get(evento.duenioId)?.nombre;

  async function borrar() {
    if (!window.confirm("¿Borrar este evento? No se puede deshacer.")) return;
    setBorrando(true);
    setErrorAccion(null);
    try {
      await borrarEvento(supabase(), evento);
      dejarAviso("Evento borrado");
      router.push("/calendario");
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setBorrando(false);
    }
  }

  return (
    <article className={c.angosta}>
      <Link className={c.regresar} href="/calendario">‹ Calendario</Link>
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      <header className={c.encabezadoEvento}>
        <span className={c.franja} style={{ background: fondoDe(evento.color) }} aria-hidden="true" />
        <h1 className={c.titulo}>{evento.titulo}</h1>
      </header>
      <dl className={c.datos}>
        <div><dt>Cuándo</dt><dd>{textoFechaEvento(evento, hoy)}</dd></div>
        <div><dt>Horario</dt><dd>{textoHorario(evento)}</dd></div>
        <div><dt>Tipo</dt><dd>{nombreTipoEvento[evento.tipo]}</dd></div>
        <div><dt>Quién lo ve</dt><dd>{nombreVisibilidadNota[evento.visibilidad]}</dd></div>
        {quien ? <div><dt>Lo creó</dt><dd>{quien}</dd></div> : null}
        {anticipacion !== "ninguno" ? <div><dt>Avísame</dt><dd>{nombreAnticipacion[anticipacion]}</dd></div> : null}
      </dl>
      <AvisoError mensaje={errorAccion} />
      {puedeEditarEvento(evento, yo, rol) ? (
        <div className={c.acciones}>
          <Boton type="button" onClick={() => setEditando(abierto)}>Editar</Boton>
          <Boton type="button" secundario className={estilos.peligro} disabled={borrando} onClick={() => void borrar()}>Borrar</Boton>
        </div>
      ) : <p className={c.ayuda}>Solo quien lo creó o un adulto de la familia puede cambiar este evento.</p>}
    </article>
  );
}
