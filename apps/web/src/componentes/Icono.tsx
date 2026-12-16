import { ICONOS, type NombreIcono } from "@kasa/compartido/navegacion";

/** Ícono de línea decorativo: el nombre accesible lo pone el botón o el texto que lo acompaña. */
export function Icono({ nombre, tamano = 24, grosor = 2 }: { nombre: NombreIcono; tamano?: number; grosor?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONOS[nombre]} />
    </svg>
  );
}
