import { estilos } from "@/componentes/Formulario";
import { ListaNotas } from "@/secciones/notas/ListaNotas";

/** Notas. Las pantallas y componentes de la sección viven en `src/secciones/notas`. */
export default function Notas() {
  return <main className={estilos.pagina}><ListaNotas /></main>;
}
