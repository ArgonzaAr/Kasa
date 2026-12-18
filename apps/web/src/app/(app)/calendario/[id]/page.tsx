import { Suspense } from "react";
import { estilos } from "@/componentes/Formulario";
import { Esqueleto } from "@/componentes/Estados";
import { VerEvento } from "@/secciones/calendario/VerEvento";

/** Un evento. El id solo se conoce al abrirlo, así que va dentro de Suspense (cacheComponents). */
export default function PaginaEvento() {
  return (
    <main className={estilos.pagina}>
      <Suspense fallback={<Esqueleto filas={2} etiqueta="Cargando el evento" />}>
        <VerEvento />
      </Suspense>
    </main>
  );
}
