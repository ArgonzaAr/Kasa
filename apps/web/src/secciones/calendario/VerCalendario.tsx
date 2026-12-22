"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Segmentado } from "@/componentes/Opciones";
import { useCuenta } from "@/lib/cuenta";
import { tomarAviso, useHoy, usePersonas } from "./datos";
import { VistaAgenda } from "./VistaAgenda";
import { VistaMes } from "./VistaMes";
import c from "./calendario.module.css";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";

type Vista = "mes" | "agenda";

/** Calendario: Mes (por defecto) o Agenda, en vivo. */
export function VerCalendario() {
  const { sesion, familia } = useCuenta();
  // La fecha de hoy solo se calcula en el navegador, ya con sesión (cacheComponents no la permite al prerenderizar).
  if (!familia || !sesion) return null;
  return <Contenido familiaId={familia.id} yo={sesion.user.id} />;
}

function Contenido({ familiaId, yo }: { familiaId: string; yo: string }) {
  const hoy = useHoy();
  const personas = usePersonas(familiaId);
  const [vista, setVista] = useState<Vista>("mes");
  const [aviso, setAviso] = useState<string | null>(null);

  // Aviso temporal al volver de guardar o borrar.
  useEffect(() => {
    const t = setTimeout(() => setAviso(tomarAviso()), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  const comunes = { familiaId, yo, personas, hoy };
  return (
    <div className={c.columna}>
      <EncabezadoPagina titulo="Calendario">
        <Link className={c.nuevo} href="/calendario/nuevo">+ Nuevo evento</Link>
      </EncabezadoPagina>
      <div role="status" aria-live="polite">{aviso ? <p className={c.avisoTemporal}>{aviso}</p> : null}</div>
      <Segmentado<Vista> etiqueta="Vista" valor={vista} alCambiar={setVista}
        opciones={[{ valor: "mes", texto: "Mes" }, { valor: "agenda", texto: "Agenda" }]} />
      {vista === "mes" ? <VistaMes {...comunes} /> : <VistaAgenda {...comunes} />}
    </div>
  );
}
