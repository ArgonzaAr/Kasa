import { Suspense } from "react";
import { estilos } from "@/componentes/Formulario";
import { Esqueleto } from "@/componentes/Estados";
import { VerNota } from "@/secciones/notas/VerNota";

/** Una nota. El id solo se conoce al abrirla, así que va dentro de Suspense (cacheComponents). */
export default function PaginaNota() {
  return (
    <main className={estilos.pagina}>
      <Suspense fallback={<Esqueleto filas={2} etiqueta="Cargando la nota" />}>
        <VerNota />
      </Suspense>
    </main>
  );
}
