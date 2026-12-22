"use client";
import { useState } from "react";
import { claveDia, eventosPorDia, sumarDias, textoDia } from "@kasa/compartido/dominio";
import type { Persona } from "@kasa/compartido/datos";
import { Boton } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { useCalendario } from "./datos";
import { FilaEvento } from "./FilaEvento";
import c from "./calendario.module.css";

const TRAMO = 90;

/** Próximos eventos desde hoy, agrupados por día. */
export function VistaAgenda({ familiaId, yo, personas, hoy }: { familiaId: string; yo: string; personas: Map<string, Persona>; hoy: Date }) {
  const [largo, setLargo] = useState(TRAMO);
  const hasta = sumarDias(hoy, largo);
  const { eventos, error, recargar } = useCalendario(familiaId, hoy.getTime(), hasta.getTime());
  const porDia = eventosPorDia(eventos ?? [], { desde: hoy, hasta });
  const nombreDia = (clave: string) => {
    const [a, m, d] = clave.split("-").map(Number);
    const texto = textoDia(new Date(a, m - 1, d), hoy);
    return clave === claveDia(hoy) ? `Hoy, ${texto}` : clave === claveDia(sumarDias(hoy, 1)) ? `Mañana, ${texto}` : texto;
  };

  return (
    <div className={c.agenda}>
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      {eventos === null ? (error ? null : <Esqueleto etiqueta="Cargando el calendario" />) : (
        <>
          {porDia.size === 0 ? (
            <EstadoVacio icono="calendario" titulo="No hay nada próximo"
              texto={`Sin eventos ni cumpleaños en los próximos ${largo} días.`}
              accion={{ texto: "Crear un evento", href: "/calendario/nuevo" }} />
          ) : [...porDia].map(([clave, suyos]) => (
            <section key={clave} className={c.grupo} aria-label={nombreDia(clave)}>
              <h2 className={c.grupoTitulo}>{nombreDia(clave)}</h2>
              <ul className={c.lista}>{suyos.map((e) => <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} conHora />)}</ul>
            </section>
          ))}
          <Boton type="button" secundario onClick={() => setLargo((l) => l + TRAMO)}>Ver {TRAMO} días más</Boton>
        </>
      )}
    </div>
  );
}
