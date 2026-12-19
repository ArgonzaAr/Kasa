import { Suspense } from "react";
import { estilos } from "@/componentes/Formulario";
import { Esqueleto } from "@/componentes/Estados";
import { VerGasto } from "@/secciones/finanzas/VerGasto";

/** Un gasto. El id solo se conoce al abrirlo, así que va dentro de Suspense (cacheComponents). */
export default function PaginaGasto() {
  return (
    <main className={estilos.pagina}>
      <Suspense fallback={<Esqueleto filas={2} etiqueta="Cargando el gasto" />}>
        <VerGasto />
      </Suspense>
    </main>
  );
}
