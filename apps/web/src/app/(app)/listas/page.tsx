"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { escucharListas, listarListas, type ResumenLista } from "@kasa/compartido/datos";
import { nombreTipoLista } from "@kasa/compartido/dominio";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { Pagina, estilos } from "@/componentes/Formulario";
import { Fila } from "@/componentes/Opciones";
import { BannerError, EstadoVacio, Esqueleto } from "@/componentes/Estados";
import { Icono } from "@/componentes/Icono";
import { supabase } from "@/lib/supabase";
import s from "@/secciones/listas/listas.module.css";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";

const centrado = { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none" } as const;

function detalle(l: ResumenLista): string {
  const partes = [nombreTipoLista[l.tipo]];
  if (l.pendientes === 0 && l.hechos === 0) partes.push("Vacía");
  else if (l.pendientes === 0) partes.push("Nada pendiente");
  else partes.push(l.pendientes === 1 ? "1 pendiente" : `${l.pendientes} pendientes`);
  if (l.totalCentavos > 0) partes.push(`Total: ${formatear(dinero(l.totalCentavos))}`);
  return partes.join(". ");
}

function Grupo({ titulo, listas }: { titulo: string; listas: ResumenLista[] }) {
  if (listas.length === 0) return null;
  return (
    <section className={s.grupo} aria-label={titulo}>
      <h2 className={s.grupoTitulo}>{titulo}</h2>
      <div className={estilos.lista}>
        {listas.map((l) => (
          <Fila key={l.id} href={`/listas/${l.id}`} titulo={l.nombre} detalle={detalle(l)}
            izquierda={<span className={s.quien} style={{ background: "var(--kasa-azul-claro)", color: "var(--kasa-marca-texto)", width: 44, height: 44 }}>
              <Icono nombre="listas" />
            </span>}>
            <Icono nombre="siguiente" tamano={20} />
          </Fila>
        ))}
      </div>
    </section>
  );
}

/** Listas (RF-18, RF-19): las de la familia y las personales, al día en vivo (RF-21). */
export default function Listas() {
  const [listas, setListas] = useState<ResumenLista[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cargar = useCallback(async () => {
    try {
      setListas(await listarListas(supabase()));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    // Varios cambios seguidos (por ejemplo, marcar tres artículos) se juntan en una sola lectura.
    const dejar = escucharListas(supabase(), () => {
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(() => void cargar(), 300);
    });
    return () => {
      clearTimeout(t);
      if (espera.current) clearTimeout(espera.current);
      dejar();
    };
  }, [cargar]);

  const familiares = (listas ?? []).filter((l) => l.visibilidad === "familiar");
  const personales = (listas ?? []).filter((l) => l.visibilidad === "personal");

  return (
    <Pagina>
      <EncabezadoPagina titulo="Listas" />
      <Link className={estilos.boton} style={centrado} href="/listas/nueva"><Icono nombre="mas" />Nueva lista</Link>
      {error ? <BannerError mensaje={error} alReintentar={() => void cargar()} /> : null}
      {listas === null && !error ? <Esqueleto etiqueta="Cargando listas" /> : null}
      {listas?.length === 0 ? (
        <EstadoVacio icono="listas" titulo="Todavía no hay listas" texto="Crea una para las compras, las tareas o lo que haga falta."
          accion={{ texto: "Crear una lista", href: "/listas/nueva" }} />
      ) : null}
      <Grupo titulo="De la familia" listas={familiares} />
      <Grupo titulo="Solo para ti" listas={personales} />
    </Pagina>
  );
}
