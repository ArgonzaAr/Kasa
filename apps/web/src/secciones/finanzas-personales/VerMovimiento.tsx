"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  borradorDeMovimiento, montoConSigno, nombreCategoriaPersonal, nombreTipoMovimiento, textoFechaMovimiento, type MovimientoPersonal,
} from "@kasa/compartido/dominio";
import { borrarMovimiento, editarMovimiento } from "@kasa/compartido/datos";
import { AvisoError, Boton, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { supabase } from "@/lib/supabase";
import { useHoy } from "@/secciones/calendario/datos";
import { dejarAviso, useMiId, useMovimiento } from "./datos";
import { EditorMovimiento } from "./EditorMovimiento";
import p from "./personales.module.css";

const LISTA = "/finanzas/personal";

/** Un movimiento mío, con Editar y Borrar. */
export function VerMovimiento() {
  const { id } = useParams<{ id: string }>();
  const yo = useMiId();
  return yo ? <Contenido key={`${yo}-${id}`} id={id} /> : null;
}

function Contenido({ id }: { id: string }) {
  const router = useRouter();
  const hoy = useHoy();
  const { movimiento, error, recargar } = useMovimiento(id);
  const [editando, setEditando] = useState<MovimientoPersonal | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  if (editando) {
    return (
      <div className={p.angosta}>
        <h1 className={p.titulo}>Editar movimiento</h1>
        <EditorMovimiento inicial={borradorDeMovimiento(editando)} editando textoGuardar="Guardar cambios" alCancelar={() => setEditando(null)}
          alGuardar={async (borrador, dia) => {
            await editarMovimiento(supabase(), { id, borrador, hoy: dia });
            dejarAviso("Movimiento guardado");
            // La página queda oculta (cacheComponents): al volver a abrirla se ve el movimiento, no el formulario.
            setEditando(null);
            router.push(LISTA);
          }} />
      </div>
    );
  }

  if (movimiento === undefined) {
    return (
      <div className={p.angosta}>
        {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={2} etiqueta="Cargando el movimiento" />}
      </div>
    );
  }

  if (!movimiento) {
    return (
      <div className={p.angosta}>
        <Link className={p.regresar} href={LISTA}>‹ Mis finanzas</Link>
        <EstadoVacio icono="finanzas" titulo="Este movimiento ya no está" texto="Se borró o no es tuyo. Los movimientos personales solo los ve su dueño."
          accion={{ texto: "Ir a mis finanzas", href: LISTA }} />
      </div>
    );
  }

  async function borrar() {
    if (!window.confirm("¿Borrar este movimiento? No se puede deshacer.")) return;
    setBorrando(true);
    setErrorAccion(null);
    try {
      await borrarMovimiento(supabase(), id);
      dejarAviso("Movimiento borrado");
      router.push(LISTA);
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setBorrando(false);
    }
  }

  return (
    <article className={p.angosta}>
      <Link className={p.regresar} href={LISTA}>‹ Mis finanzas</Link>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      <h1 className={p.titulo}>{montoConSigno(movimiento)}</h1>
      <dl className={p.datos}>
        <div><dt>Tipo</dt><dd>{nombreTipoMovimiento[movimiento.tipo]}</dd></div>
        <div><dt>Categoría</dt><dd>{nombreCategoriaPersonal(movimiento.tipo, movimiento.categoria)}</dd></div>
        <div><dt>Fecha</dt><dd>{textoFechaMovimiento(movimiento.fecha, hoy)}</dd></div>
        {movimiento.nota ? <div><dt>Nota</dt><dd>{movimiento.nota}</dd></div> : null}
        <div><dt>Quién lo ve</dt><dd>Solo tú</dd></div>
      </dl>
      <AvisoError mensaje={errorAccion} />
      <div className={p.acciones}>
        <Boton type="button" onClick={() => setEditando(movimiento)}>Editar</Boton>
        <Boton type="button" secundario className={estilos.peligro} disabled={borrando} onClick={() => void borrar()}>Borrar</Boton>
      </div>
    </article>
  );
}
