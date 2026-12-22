import { estilos } from "@/componentes/Formulario";
import { PagarCuenta } from "@/secciones/por-pagar/Pantallas";

/** Marcar como pagada (SPEC 11). */
export default function Pagina() {
  return <main className={estilos.pagina}><PagarCuenta /></main>;
}
