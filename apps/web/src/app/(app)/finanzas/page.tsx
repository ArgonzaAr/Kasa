import { estilos } from "@/componentes/Formulario";
import { VerFinanzas } from "@/secciones/finanzas/VerFinanzas";

/** Finanzas. Las pantallas y componentes de la sección viven en `src/secciones/finanzas`. */
export default function Finanzas() {
  return <main className={estilos.pagina}><VerFinanzas /></main>;
}
