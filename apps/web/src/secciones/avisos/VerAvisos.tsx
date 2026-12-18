"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { guardarPreferencia, leerPreferencias, listarAvisos, marcarLeidos } from "@kasa/compartido/datos";
import {
  ayudaTipoAviso, haceCuanto, nombreTipoAviso, preferenciasCompletas, textoSinLeer, tiposVisibles, type Aviso, type TipoAviso,
} from "@kasa/compartido/dominio";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { AvisoError, Pagina } from "@/componentes/Formulario";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import a from "./avisos.module.css";

/**
 * Perfil → Avisos (SPEC 05): qué avisos recibo y los más recientes. En el portal no hay
 * push: los avisos se ven aquí y llegan al teléfono como notificación.
 */
export function VerAvisos() {
  const { sesion, familia } = useCuenta();
  const yo = sesion?.user.id;
  const [avisos, setAvisos] = useState<Aviso[] | null>(null);
  const [preferencias, setPreferencias] = useState<Record<TipoAviso, boolean> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      const [lista, guardadas] = await Promise.all([listarAvisos(supabase()), leerPreferencias(supabase())]);
      setAvisos(lista);
      setPreferencias(preferenciasCompletas(guardadas));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void recargar(), 0);
    const alVolver = () => {
      if (document.visibilityState === "visible") void recargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [recargar]);

  async function cambiar(tipo: TipoAviso, activo: boolean) {
    if (!yo || !preferencias) return;
    const antes = preferencias;
    setPreferencias({ ...preferencias, [tipo]: activo });
    setErrorGuardar(null);
    try {
      await guardarPreferencia(supabase(), yo, tipo, activo);
    } catch (e) {
      setPreferencias(antes);
      setErrorGuardar((e as Error).message);
    }
  }

  async function leer(ids?: string[]) {
    setAvisos((l) => l?.map((x) => (!ids || ids.includes(x.id) ? { ...x, leido: true } : x)) ?? l);
    try {
      await marcarLeidos(supabase(), ids);
    } catch (e) {
      setErrorGuardar((e as Error).message);
      void recargar();
    }
  }

  if (!familia) return null;
  const sinLeer = (avisos ?? []).some((x) => !x.leido);

  return (
    <Pagina titulo="Avisos" subtitulo="Elige qué avisos recibes. Llegan a tu teléfono como notificación y aquí ves los más recientes.">
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {preferencias === null && !error ? <Esqueleto etiqueta="Cargando avisos" /> : null}

      {preferencias ? (
        <section className={a.grupo} aria-labelledby="titulo-preferencias">
          <h2 id="titulo-preferencias" className={a.grupoTitulo}>Qué te avisamos</h2>
          {tiposVisibles(familia.rol).map((tipo) => (
            <label key={tipo} className={a.preferencia}>
              <span className={a.preferenciaTexto}>
                <span className={a.preferenciaNombre}>{nombreTipoAviso[tipo]}</span>
                <span className={a.ayuda}>{ayudaTipoAviso[tipo]}</span>
              </span>
              <input type="checkbox" role="switch" className={a.interruptor} checked={preferencias[tipo]}
                onChange={(e) => void cambiar(tipo, e.target.checked)} />
            </label>
          ))}
          <AvisoError mensaje={errorGuardar} />
        </section>
      ) : null}

      {avisos ? (
        <section className={a.grupo} aria-labelledby="titulo-recientes">
          <div className={a.encabezado}>
            <h2 id="titulo-recientes" className={a.grupoTitulo}>Recientes</h2>
            <span className={a.ayuda}>{textoSinLeer(avisos)}</span>
          </div>
          {avisos.length === 0 ? (
            <EstadoVacio icono="avisos" titulo="Sin avisos por ahora"
              texto="Aquí verás tus recordatorios y lo que la familia agrega a las listas." />
          ) : (
            <>
              {sinLeer ? (
                <button type="button" className={a.marcar} onClick={() => void leer()}>Marcar todo como leído</button>
              ) : null}
              <ul className={a.lista}>
                {avisos.map((x) => {
                  const contenido = (
                    <>
                      {x.leido ? null : <span className={a.nuevo}>Nuevo</span>}
                      <span className={a.texto}>
                        <span className={x.leido ? a.titulo : a.tituloNuevo}>{x.titulo}</span>
                        {x.cuerpo ? <span className={a.cuerpo}>{x.cuerpo}</span> : null}
                        <span className={a.ayuda}>{nombreTipoAviso[x.tipo]}, {haceCuanto(x.creadoEn)}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={x.id}>
                      {x.ruta ? (
                        <Link className={a.aviso} href={x.ruta} onClick={() => { if (!x.leido) void leer([x.id]); }}>{contenido}</Link>
                      ) : <div className={a.aviso}>{contenido}</div>}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      ) : null}
    </Pagina>
  );
}
