"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  borradorDe,
  puedeCambiarVisibilidad,
  puedeEditarNota,
  tituloVisible,
  type BorradorNota,
  type Nota,
} from "@kasa/compartido/dominio";
import { actualizarNota, borrarNota, crearNota, fijarNota, marcarCasilla } from "@kasa/compartido/datos";
import { AvisoError, Boton, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { dejarAviso, useNombres, useNotas } from "./datos";
import { EditorNota } from "./EditorNota";
import { Etiquetas, autoria } from "./TarjetaNota";
import n from "./notas.module.css";

/** Una nota: se ve y se marcan casillas en vivo; Editar, Fijar y Borrar si se puede. */
export function VerNota() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { sesion, familia } = useCuenta();
  const yo = sesion?.user.id;
  const { notas, error, recargar, aplicar } = useNotas();
  const nombres = useNombres(familia?.id);
  // Versión con la que se empezó a editar; si la nota cambia o se borra mientras tanto, se avisa.
  const [editando, setEditando] = useState<Nota | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const nota = notas?.find((x) => x.id === id) ?? null;

  if (!familia) return null;

  if (editando) {
    const borrada = notas !== null && !nota;
    const cambio = nota && nota.actualizadoEn !== editando.actualizadoEn;
    const aviso = borrada ? (
      <div className={n.cambioRemoto} role="status">
        Alguien borró esta nota mientras la editabas. Si guardas, se guarda como una nota nueva.
      </div>
    ) : cambio ? (
      <div className={n.cambioRemoto} role="status">
        <span>Alguien cambió esta nota mientras la editabas. Si guardas, se queda tu versión.</span>
        <button type="button" className={n.agregarCasilla} onClick={() => setEditando(nota)}>Ver la versión nueva</button>
      </div>
    ) : null;

    async function guardar(b: BorradorNota) {
      if (borrada) await crearNota(supabase(), { duenioId: yo!, familiaId: familia!.id, borrador: b });
      else aplicar({ tipo: "guardada", nota: await actualizarNota(supabase(), editando!, b, familia!.id) });
      dejarAviso("Nota guardada");
      // La página queda oculta (cacheComponents): al volver a abrirla se ve la nota, no el editor.
      setEditando(null);
      router.push("/notas");
    }

    return (
      <div className={n.angosta}>
        <h1 className={n.titulo}>Editar nota</h1>
        <EditorNota key={editando.actualizadoEn} inicial={borradorDe(editando)} textoGuardar="Guardar cambios"
          puedeCambiarVisibilidad={borrada || puedeCambiarVisibilidad(editando, yo)}
          alGuardar={guardar} alCancelar={() => setEditando(null)} aviso={aviso} />
      </div>
    );
  }

  if (!notas) {
    return (
      <div className={n.angosta}>
        {error ? <BannerError mensaje={error} alReintentar={recargar} /> : <Esqueleto filas={2} etiqueta="Cargando la nota" />}
      </div>
    );
  }

  if (!nota) {
    return (
      <div className={n.angosta}>
        <Link className={n.regresar} href="/notas">‹ Notas</Link>
        <EstadoVacio icono="notas" titulo="Esta nota ya no está"
          texto="Se borró o no la puedes ver. Las notas personales solo las ve quien las escribió."
          accion={{ texto: "Ir a Notas", href: "/notas" }} />
      </div>
    );
  }

  const editable = puedeEditarNota(nota, yo, familia.rol);

  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    setErrorAccion(null);
    try {
      await accion();
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setOcupado(false);
    }
  }

  async function marcar(casillaId: string, hecha: boolean) {
    const actual = nota!;
    if (actual.contenido.tipo !== "casillas") return;
    // Se ve marcada de inmediato; si la base dice que no, se vuelve a leer.
    aplicar({ tipo: "guardada", nota: { ...actual, contenido: { tipo: "casillas",
      casillas: actual.contenido.casillas.map((c) => (c.id === casillaId ? { ...c, hecha } : c)) } } });
    await hacer(async () => aplicar({ tipo: "guardada", nota: await marcarCasilla(supabase(), actual, casillaId, hecha) }));
  }

  async function borrar() {
    if (!window.confirm("¿Borrar esta nota? No se puede deshacer.")) return;
    await hacer(async () => {
      await borrarNota(supabase(), nota!.id);
      aplicar({ tipo: "borrada", id: nota!.id });
      dejarAviso("Nota borrada");
      router.push("/notas");
    });
  }

  return (
    <article className={n.angosta}>
      <Link className={n.regresar} href="/notas">‹ Notas</Link>
      <header className={estilos.campos}>
        <h1 className={n.titulo}>{tituloVisible(nota)}</h1>
        <p className={n.meta}><Etiquetas nota={nota} /><span>{autoria(nota, yo, nombres)}</span></p>
      </header>

      {nota.contenido.tipo === "texto" ? (
        nota.contenido.texto.trim() ? <p className={n.cuerpo}>{nota.contenido.texto}</p> : <p className={n.ayuda}>Esta nota solo tiene título.</p>
      ) : nota.contenido.casillas.length ? (
        <ul className={n.casillas} aria-label="Casillas">
          {nota.contenido.casillas.map((c) => (
            <li key={c.id}>
              <label className={n.casilla}>
                <input type="checkbox" checked={c.hecha} disabled={!editable}
                  onChange={(e) => void marcar(c.id, e.target.checked)} />
                <span className={c.hecha ? n.casillaHecha : undefined}>{c.texto}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : <p className={n.ayuda}>Esta nota todavía no tiene casillas.</p>}

      {!editable ? (
        <p className={n.ayuda}>Solo quien la escribió o un adulto de la familia puede cambiar esta nota.</p>
      ) : null}
      <AvisoError mensaje={errorAccion} />

      {editable ? (
        <div className={n.acciones}>
          <Boton type="button" onClick={() => setEditando(nota)}>Editar</Boton>
          <Boton type="button" secundario disabled={ocupado}
            onClick={() => void hacer(async () => aplicar({ tipo: "guardada", nota: await fijarNota(supabase(), nota.id, !nota.fijada) }))}>
            {nota.fijada ? "Dejar de fijar" : "Fijar arriba"}
          </Boton>
          <Boton type="button" secundario className={estilos.peligro} disabled={ocupado} onClick={() => void borrar()}>Borrar</Boton>
        </div>
      ) : null}
    </article>
  );
}
