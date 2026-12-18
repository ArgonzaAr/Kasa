"use client";
import { useMemo } from "react";
import type { Persona } from "@kasa/compartido/datos";
import { nombreRol, rangoInicio, soloInvitar, sumarDias, textoHoy, type Rol } from "@kasa/compartido/dominio";
import { EstadoVacio } from "@/componentes/Estados";
import { estilos } from "@/componentes/Formulario";
import { useCuenta } from "@/lib/cuenta";
import { useCalendario } from "@/secciones/calendario/datos";
import { useNotas } from "@/secciones/notas/datos";
import { BloqueCalendario, BloqueListas, BloqueNotas } from "./Bloques";
import { useAhora, useIntegrantes, useListas } from "./datos";
import i from "./inicio.module.css";

/** Inicio, el resumen del día (RF-11): calendario de hoy y mañana, listas activas y últimas notas, en vivo. */
export function VerInicio() {
  const { sesion, familia } = useCuenta();
  // La hora solo se toma en el navegador, ya con sesión (cacheComponents no la permite al prerenderizar).
  if (!familia || !sesion) return null;
  return <Contenido familiaId={familia.id} familiaNombre={familia.nombre} rol={familia.rol} yo={sesion.user.id} />;
}

function Contenido({ familiaId, familiaNombre, rol, yo }:
  { familiaId: string; familiaNombre: string; rol: Rol; yo: string }) {
  const ahora = useAhora();
  // El rango solo cambia al cambiar el día, no cada minuto.
  const dia = sumarDias(ahora, 0).getTime();
  const { desde, hasta } = useMemo(() => {
    const r = rangoInicio(new Date(dia));
    return { desde: r.desde.getTime(), hasta: r.hasta.getTime() };
  }, [dia]);

  const calendario = useCalendario(familiaId, desde, hasta);
  const listas = useListas();
  const notas = useNotas();
  const integrantes = useIntegrantes(familiaId);

  const personas = useMemo(() => new Map<string, Persona>((integrantes ?? []).map((x) => [x.id, { nombre: x.nombre, color: x.color }])), [integrantes]);
  const nombres = useMemo(() => new Map((integrantes ?? []).map((x) => [x.id, x.nombre])), [integrantes]);

  const invitar = soloInvitar({
    rol,
    integrantes: integrantes?.length ?? null,
    eventos: calendario.eventos?.length ?? null,
    listas: listas.listas?.filter((l) => l.pendientes > 0).length ?? null,
    notas: notas.notas?.length ?? null,
  });

  return (
    <main className={estilos.pagina}>
      <div className={i.columna}>
        <header className={i.encabezado}>
          <h1 className={i.titulo}>{familiaNombre}</h1>
          <p className={i.fecha}>{textoHoy(ahora)}</p>
          <p className={i.rol}>Eres {nombreRol[rol]}.</p>
        </header>
        {invitar ? (
          <EstadoVacio icono="inicio" titulo="Tu familia empieza aquí"
            texto="Invita a quienes viven contigo para compartir el calendario, las listas y las notas."
            accion={{ texto: "Invitar a tu familia", href: "/familia/invitar" }} />
        ) : (
          <div className={i.bloques}>
            <BloqueCalendario lectura={{ datos: calendario.eventos, error: calendario.error, recargar: () => void calendario.recargar() }}
              ahora={ahora} yo={yo} personas={personas} />
            <BloqueListas lectura={{ datos: listas.listas, error: listas.error, recargar: () => void listas.recargar() }} />
            <BloqueNotas lectura={{ datos: notas.notas, error: notas.error, recargar: () => void notas.recargar() }} yo={yo} nombres={nombres} />
          </div>
        )}
      </div>
    </main>
  );
}
