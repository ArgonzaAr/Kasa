import { Suspense } from "react";
import { Esqueleto } from "@/componentes/Estados";
import { NotaDeLaRuta } from "@/secciones/notas/VerNota";

/** Una nota, al lado de Tus notas (SPEC 19). El id solo se conoce al abrirla, así que va dentro de Suspense (cacheComponents). */
export default function PaginaNota() {
  return (
    <Suspense fallback={<Esqueleto filas={2} etiqueta="Cargando la nota" />}>
      <NotaDeLaRuta />
    </Suspense>
  );
}
