import { estilos } from "@/componentes/Formulario";
import { VerCalendario } from "@/secciones/calendario/VerCalendario";

/** Calendario. Las pantallas y componentes de la sección viven en `src/secciones/calendario`. */
export default function Calendario() {
  return <main className={estilos.pagina}><VerCalendario /></main>;
}
