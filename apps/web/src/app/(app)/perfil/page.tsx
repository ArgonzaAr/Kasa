"use client";
import { useState } from "react";
import Link from "next/link";
import { nombreRol, permisos, textoMiFamilia, textoSeUnio } from "@kasa/compartido/dominio";
import { Avatar } from "@/componentes/Avatar";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";
import { Esqueleto } from "@/componentes/Estados";
import { estilos } from "@/componentes/Formulario";
import { Icono } from "@/componentes/Icono";
import { cerrarSesion, useCuenta } from "@/lib/cuenta";
import { useIntegrantes } from "@/secciones/inicio/datos";
import s from "@/secciones/perfil/perfil.module.css";

/**
 * Familia y ajustes (SPEC 21): Integrantes, Mi perfil y Ajustes lado a lado. Invitar y Agregar
 * a un Menor solo para quien puede; editar el perfil y administrar roles siguen en sus páginas.
 */
export default function Perfil() {
  const { sesion, familia } = useCuenta();
  const [saliendo, setSaliendo] = useState(false);
  const integrantes = useIntegrantes(familia?.id ?? "");
  if (!familia || !sesion) return null;
  const yo = sesion.user.id;
  const mio = integrantes?.find((i) => i.id === yo);
  const { invitar, administrarFamilia } = permisos(familia.rol);

  async function salir() {
    setSaliendo(true);
    await cerrarSesion();
  }

  return (
    <main className={estilos.pagina}>
      <div className={s.pagina}>
        <EncabezadoPagina titulo="Familia y ajustes" />
        <p className={s.rol}>Eres {nombreRol[familia.rol]}.</p>
        <div className={s.secciones}>
          <section className={s.seccion} aria-labelledby="titulo-integrantes">
            <h2 id="titulo-integrantes" className={s.titulo}>Integrantes</h2>
            {integrantes === null ? <Esqueleto filas={3} etiqueta="Cargando a tu familia" /> : (
              <ul className={s.integrantes}>
                {integrantes.map((i) => (
                  <li key={i.id} className={s.integrante}>
                    <Avatar nombre={i.nombre} color={i.color} fotoRuta={i.fotoRuta} />
                    <span className={s.integranteTexto}>
                      <span className={s.nombre}>{i.id === yo ? `${i.nombre} (tú)` : i.nombre}</span>
                      <span className={s.detalle}>{textoSeUnio(i.desde)}</span>
                    </span>
                    <span className={s.etiqueta}>{nombreRol[i.rol]}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className={s.botones}>
              <Link className={s.secundario} href="/familia" aria-label={`Mi familia: ${textoMiFamilia(integrantes?.length ?? 0, familia.rol)}`}>
                Mi familia
              </Link>
              {invitar ? <Link className={s.principal} href="/familia/invitar">Invitar a alguien</Link> : null}
              {administrarFamilia ? <Link className={s.secundario} href="/familia/agregar-menor">Agregar a un Menor</Link> : null}
            </div>
            {invitar ? <p className={s.nota}>Las invitaciones vencen en 24 horas y sirven para una sola persona.</p> : null}
          </section>

          <section className={s.seccionSuperficie} aria-labelledby="titulo-mi-perfil">
            <h2 id="titulo-mi-perfil" className={s.titulo}>Mi perfil</h2>
            <div className={s.yo}>
              <Avatar nombre={mio?.nombre ?? ""} color={mio?.color ?? null} fotoRuta={mio?.fotoRuta} tamano={64} />
              <span className={s.integranteTexto}>
                <span className={s.nombre}>{mio?.nombre ?? ""}</span>
                <span className={s.detalle}>{nombreRol[familia.rol]}</span>
              </span>
            </div>
            <Link className={s.principal} href="/perfil/editar">Editar mi perfil</Link>
          </section>

          <section className={s.seccion} aria-labelledby="titulo-ajustes">
            <h2 id="titulo-ajustes" className={s.titulo}>Ajustes</h2>
            <ul className={s.ajustes}>
              <li>
                <Link className={s.ajuste} href="/perfil/avisos">
                  <span className={s.ajusteNombre}>Avisos<span className={s.detalle}>Qué te avisamos y lo más reciente</span></span>
                  <Icono nombre="siguiente" tamano={20} />
                </Link>
              </li>
              <li className={s.ajuste}>
                <span className={s.ajusteNombre}>Modo oscuro</span>
                <span className={s.ajusteValor}>Como el equipo</span>
              </li>
            </ul>
            <div className={s.botones}>
              <button type="button" className={s.secundario} onClick={() => void salir()} disabled={saliendo} aria-busy={saliendo}>
                {saliendo ? "Cerrando sesión…" : "Cerrar sesión"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
