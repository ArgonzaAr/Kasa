"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { dinero, formatear } from "@kasa/compartido/dinero";
import {
  borradorDeDivision, borradorDeGasto, confirmacionBorrarGasto, textoAlBorrarCompra, textoDeLaLista, detallePartes, nombreCategoria, nombrePersona, puedeEditarGasto, TODA_LA_CASA,
  textoFechaGasto, textoPagadoDesde, type Gasto, type Rol,
} from "@kasa/compartido/dominio";
import { borrarGasto, editarGasto } from "@kasa/compartido/datos";
import { AvisoError, Boton, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { useHoy } from "@/secciones/calendario/datos";
import { dejarAviso, useGasto, useOpcionesGasto } from "./datos";
import { EditorGasto } from "./EditorGasto";
import f from "./finanzas.module.css";

/** Un gasto; Editar y Borrar para los adultos. */
export function VerGasto() {
  const { id } = useParams<{ id: string }>();
  const { sesion, familia } = useCuenta();
  if (!familia || !sesion) return null;
  return <Contenido key={id} id={id} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} />;
}

function Contenido({ id, yo, familiaId, rol }: { id: string; yo: string; familiaId: string; rol: Rol }) {
  const router = useRouter();
  const hoy = useHoy();
  const { leido, error, recargar } = useGasto(id, familiaId);
  const { opciones, error: errorOpciones, recargar: recargarOpciones } = useOpcionesGasto(familiaId);
  const [editando, setEditando] = useState<Gasto | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  const fallo = error ?? errorOpciones;
  const reintentar = () => {
    void recargar();
    void recargarOpciones();
  };

  if (!leido || !opciones) {
    return (
      <div className={f.angosta}>
        {fallo ? <BannerError mensaje={fallo} alReintentar={reintentar} /> : <Esqueleto filas={2} etiqueta="Cargando el gasto" />}
      </div>
    );
  }
  const { gasto, partes, compra, personas } = leido;

  if (editando) {
    return (
      <div className={f.angosta}>
        <h1 className={f.titulo}>Editar gasto</h1>
        <EditorGasto inicial={borradorDeGasto(editando)} rol={rol} yo={yo} categorias={opciones.categorias} integrantes={opciones.integrantes}
          nombrar={(x) => nombrePersona(x, yo, personas)} editando textoGuardar="Guardar cambios" alCancelar={() => setEditando(null)}
          division={borradorDeDivision(partes)} cuentas={opciones.cuentas}
          alGuardar={async (borrador, dia, division) => {
            await editarGasto(supabase(), { id, familiaId, borrador, hoy: dia, division });
            dejarAviso("Gasto guardado");
            // La página queda oculta (cacheComponents): al volver a abrirla se ve el gasto, no el formulario.
            setEditando(null);
            router.push("/finanzas");
          }} />
      </div>
    );
  }

  if (!gasto) {
    return (
      <div className={f.angosta}>
        <Link className={f.regresar} href="/finanzas">‹ Finanzas</Link>
        <EstadoVacio icono="finanzas" titulo="Este gasto ya no está" texto="Se borró o no lo puedes ver." accion={{ texto: "Ir a Finanzas", href: "/finanzas" }} />
      </div>
    );
  }

  async function borrar() {
    const extra = compra ? textoAlBorrarCompra(compra.nombreLista, compra.cantidad) : null;
    if (!window.confirm(confirmacionBorrarGasto(partes, yo, personas, extra))) return;
    setBorrando(true);
    setErrorAccion(null);
    try {
      await borrarGasto(supabase(), id);
      dejarAviso("Gasto borrado");
      router.push("/finanzas");
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setBorrando(false);
    }
  }

  return (
    <article className={f.angosta}>
      <Link className={f.regresar} href="/finanzas">‹ Finanzas</Link>
      {fallo ? <BannerError mensaje={fallo} alReintentar={reintentar} /> : null}
      <h1 className={f.titulo}>{formatear(dinero(gasto.montoCentavos, gasto.moneda))}</h1>
      <dl className={f.datos}>
        <div><dt>Categoría</dt><dd>{nombreCategoria(gasto.categoriaId, opciones.categorias)}</dd></div>
        <div><dt>Quién pagó</dt><dd>{nombrePersona(gasto.pagoUsuarioId, yo, personas)}</dd></div>
        <div><dt>Para quién</dt><dd>{gasto.beneficiarioId ? nombrePersona(gasto.beneficiarioId, yo, personas) : TODA_LA_CASA}</dd></div>
        <div><dt>Fecha</dt><dd>{textoFechaGasto(gasto.fecha, hoy)}</dd></div>
        {gasto.nota ? <div><dt>Nota</dt><dd>{gasto.nota}</dd></div> : null}
        {gasto.creadoPor ? <div><dt>Lo registró</dt><dd>{nombrePersona(gasto.creadoPor, yo, personas)}</dd></div> : null}
        {gasto.cuentaId ? (() => {
          const cuenta = opciones.cuentas.find((c) => c.id === gasto.cuentaId);
          return cuenta ? (
            <div><dt>Cuenta</dt><dd><Link className={f.enlaceDato} href={`/finanzas/cuentas/${cuenta.id}`}>{textoPagadoDesde(cuenta)}</Link></dd></div>
          ) : null;
        })() : null}
        {compra ? (
          <div><dt>Compra</dt><dd><Link className={f.enlaceDato} href={`/listas/${compra.listaId}`}>{textoDeLaLista(compra.nombreLista, compra.cantidad)}</Link></dd></div>
        ) : null}
      </dl>
      {partes.length > 1 ? (
        <section className={f.seccion} aria-labelledby="titulo-division">
          <h2 id="titulo-division" className={f.subtitulo}>Cómo se dividió</h2>
          <ul className={f.partes}>
            {detallePartes({ partes, pagoId: gasto.pagoUsuarioId, yo, personas }).map((p) => (
              <li key={p.usuarioId} className={f.parteFila}>
                <span className={f.filaTexto}>
                  <span className={f.filaTitulo}>{p.nombre}</span>
                  <span className={f.filaDetalle}>{p.nota}</span>
                </span>
                <span className={f.monto}>{p.monto}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <AvisoError mensaje={errorAccion} />
      {puedeEditarGasto(rol) ? (
        <div className={f.acciones}>
          <Boton type="button" onClick={() => setEditando(gasto)}>Editar</Boton>
          <Boton type="button" secundario className={estilos.peligro} disabled={borrando} onClick={() => void borrar()}>Borrar</Boton>
        </div>
      ) : <p className={f.ayuda}>Si algo está mal, pídele a un adulto que lo corrija.</p>}
    </article>
  );
}
