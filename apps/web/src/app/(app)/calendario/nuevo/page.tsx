import { estilos } from "@/componentes/Formulario";
import { NuevoEvento } from "@/secciones/calendario/NuevoEvento";

export default function PaginaNuevoEvento() {
  return <main className={estilos.pagina}><NuevoEvento /></main>;
}
