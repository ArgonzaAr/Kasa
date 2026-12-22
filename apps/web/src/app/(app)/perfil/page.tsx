"use client";
import { useState } from "react";
import { nombreRol, permisos } from "@kasa/compartido/dominio";
import { Boton, Pagina, estilos } from "@/componentes/Formulario";
import { Fila } from "@/componentes/Opciones";
import { cerrarSesion, useCuenta } from "@/lib/cuenta";
import { EncabezadoPagina } from "@/componentes/EncabezadoPagina";

/** Perfil (especificación, sección 2): agrupa lo de la cuenta y la familia. Invitar solo para quien puede. */
export default function Perfil() {
  const { familia } = useCuenta();
  const [saliendo, setSaliendo] = useState(false);
  if (!familia) return null;

  async function salir() {
    setSaliendo(true);
    await cerrarSesion();
  }

  return (
    <Pagina>
      <EncabezadoPagina titulo="Familia y ajustes" />
      <p className={estilos.subtitulo}>Eres {nombreRol[familia.rol]}.</p>
      <div className={estilos.lista}>
        <Fila titulo="Editar mi perfil" detalle="Nombre, foto, color y cumpleaños" href="/perfil/editar" />
        <Fila titulo="Mi familia" detalle="Integrantes y roles" href="/familia" />
        <Fila titulo="Avisos" detalle="Qué te avisamos y lo más reciente" href="/perfil/avisos" />
        {permisos(familia.rol).invitar ? <Fila titulo="Invitar" detalle="Comparte un código de 24 horas" href="/familia/invitar" /> : null}
      </div>
      <div className={estilos.acciones}>
        <Boton secundario type="button" onClick={salir} cargando={saliendo}>Cerrar sesión</Boton>
      </div>
    </Pagina>
  );
}
