import { estilos } from "@/componentes/Formulario";
import { RegistrarCompra } from "@/secciones/listas/RegistrarCompra";

/** Registrar la compra de una lista como gasto (SPEC 09). */
export default function GastoDeLista() {
  return <main className={estilos.pagina}><RegistrarCompra /></main>;
}
