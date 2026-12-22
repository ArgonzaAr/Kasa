import { estilos } from "@/componentes/Formulario";
import { DarDinero } from "@/secciones/menores/Pantallas";

/** Dar dinero a un Menor (SPEC 12). */
export default function Pagina() {
  return <main className={estilos.pagina}><DarDinero /></main>;
}
