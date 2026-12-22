"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Segmentado } from "@/componentes/Opciones";
import { claveDia, permisos, type Rol } from "@kasa/compartido/dominio";
import { useCuenta } from "@/lib/cuenta";
import { usePorPagar } from "@/secciones/por-pagar/datos";
import { tomarAviso, useHoy, usePersonas } from "./datos";
import { VistaAgenda } from "./VistaAgenda";
import { VistaMes } from "./VistaMes";
import c from "./calendario.module.css";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";

type Vista = "mes" | "agenda";

/** Calendario: Mes (por defecto, con el detalle del día al lado y los pagos para adultos; SPEC 17) o Agenda, en vivo. */
export function VerCalendario() {
  const { sesion, familia } = useCuenta();
  // La fecha de hoy solo se calcula en el navegador, ya con sesión (cacheComponents no la permite al prerenderizar).
  if (!familia || !sesion) return null;
  return <Contenido familiaId={familia.id} yo={sesion.user.id} rol={familia.rol} />;
}

function Contenido({ familiaId, yo, rol }: { familiaId: string; yo: string; rol: Rol }) {
  const hoy = useHoy();
  // Los pagos solo los ven los adultos (SPEC 11); a un Menor no se le pide nada.
  const adulto = permisos(rol).finanzasFamiliares;
  const { cuentas } = usePorPagar(familiaId, claveDia(hoy), adulto);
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
    <div className={c.pagina}>
      <EncabezadoPagina titulo="Calendario">
        <Link className={c.nuevo} href="/calendario/nuevo">+ Nuevo evento</Link>
      </EncabezadoPagina>
      <div role="status" aria-live="polite">{aviso ? <p className={c.avisoTemporal}>{aviso}</p> : null}</div>
      <Segmentado<Vista> etiqueta="Vista" valor={vista} alCambiar={setVista}
        opciones={[{ valor: "mes", texto: "Mes" }, { valor: "agenda", texto: "Agenda" }]} />
      {vista === "mes" ? <VistaMes {...comunes} pagos={adulto ? cuentas : null} /> : <VistaAgenda {...comunes} />}
    </div>
  );
}
