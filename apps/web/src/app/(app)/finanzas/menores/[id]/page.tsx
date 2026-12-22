import { estilos } from "@/componentes/Formulario";
import { VerDineroMenor } from "@/secciones/menores/Pantallas";

/** Dinero de un Menor (SPEC 12). */
export default function Pagina() {
  return <main className={estilos.pagina}><VerDineroMenor /></main>;
}
