import { estilos } from "@/componentes/Formulario";
import { NuevaPorPagar } from "@/secciones/por-pagar/Pantallas";

/** Nueva cuenta por pagar (SPEC 11). */
export default function Pagina() {
  return <main className={estilos.pagina}><NuevaPorPagar /></main>;
}
