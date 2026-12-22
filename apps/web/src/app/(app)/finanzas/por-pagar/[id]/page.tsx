import { estilos } from "@/componentes/Formulario";
import { VerCuentaPorPagar } from "@/secciones/por-pagar/Pantallas";

/** Una cuenta por pagar (SPEC 11). */
export default function Pagina() {
  return <main className={estilos.pagina}><VerCuentaPorPagar /></main>;
}
