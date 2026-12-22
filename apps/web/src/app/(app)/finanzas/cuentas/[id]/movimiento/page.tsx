import { estilos } from "@/componentes/Formulario";
import { NuevoMovimiento } from "@/secciones/cuentas/NuevoMovimiento";

/** Depósito, retiro o transferencia (SPEC 10). */
export default function Pagina() {
  return <main className={estilos.pagina}><NuevoMovimiento /></main>;
}
