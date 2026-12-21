import { Suspense } from "react";
import { estilos } from "@/componentes/Formulario";
import { Esqueleto } from "@/componentes/Estados";
import { VerMovimiento } from "@/secciones/finanzas-personales/VerMovimiento";

/** Un movimiento. El id solo se conoce al abrirlo, así que va dentro de Suspense (cacheComponents). */
export default function PaginaMovimiento() {
  return (
    <main className={estilos.pagina}>
      <Suspense fallback={<Esqueleto filas={2} etiqueta="Cargando el movimiento" />}>
        <VerMovimiento />
      </Suspense>
    </main>
  );
}
