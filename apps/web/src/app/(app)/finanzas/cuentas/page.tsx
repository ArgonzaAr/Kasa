import { estilos } from "@/componentes/Formulario";
import { VerCuentas } from "@/secciones/cuentas/VerCuentas";

/** Cuentas compartidas (SPEC 10). */
export default function Pagina() {
  return <main className={estilos.pagina}><VerCuentas /></main>;
}
