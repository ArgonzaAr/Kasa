import { estilos } from "@/componentes/Formulario";
import { VerSaldos } from "@/secciones/saldos/VerSaldos";

/** Quién debe a quién (SPEC 08). Las pantallas viven en `src/secciones/saldos`. */
export default function Saldos() {
  return <main className={estilos.pagina}><VerSaldos /></main>;
}
