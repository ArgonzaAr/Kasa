import { estilos } from "@/componentes/Formulario";
import { VerPersonales } from "@/secciones/finanzas-personales/VerPersonales";

/** Finanzas personales. Las pantallas y componentes viven en `src/secciones/finanzas-personales`. */
export default function FinanzasPersonales() {
  return <main className={estilos.pagina}><VerPersonales /></main>;
}
