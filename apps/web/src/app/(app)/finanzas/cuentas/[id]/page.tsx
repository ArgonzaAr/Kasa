import { estilos } from "@/componentes/Formulario";
import { VerCuenta } from "@/secciones/cuentas/VerCuenta";

/** Una cuenta compartida (SPEC 10). */
export default function Pagina() {
  return <main className={estilos.pagina}><VerCuenta /></main>;
}
