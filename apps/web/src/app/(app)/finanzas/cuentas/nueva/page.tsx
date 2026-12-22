import { estilos } from "@/componentes/Formulario";
import { NuevaCuenta } from "@/secciones/cuentas/NuevaCuenta";

/** Nueva cuenta compartida (SPEC 10). */
export default function Pagina() {
  return <main className={estilos.pagina}><NuevaCuenta /></main>;
}
