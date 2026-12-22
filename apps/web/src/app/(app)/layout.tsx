"use client";
import type { ReactNode } from "react";
import { useFamiliaRequerida } from "@/lib/cuenta";
import { Pagina } from "@/componentes/Formulario";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { ProveedorAgregar } from "@/navegacion/Agregar";
import { Navegacion } from "@/navegacion/Navegacion";
import s from "@/navegacion/navegacion.module.css";

/**
 * Todo lo que necesita sesión y familia vive en este grupo y lleva la navegación.
 * Acceso, empezar, crear familia y unirme quedan fuera, sin barra.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  const { familia, cargando, error, recargar } = useFamiliaRequerida();

  if (error) {
    return (
      <Pagina titulo="No pudimos cargar tu familia">
        <BannerError mensaje={error} alReintentar={recargar} />
      </Pagina>
    );
  }
  if (cargando || !familia) {
    return <Pagina><Esqueleto /></Pagina>;
  }
  return (
    <ProveedorAgregar>
      <div className={s.app}>
        <Navegacion />
        <div className={s.contenido}>{children}</div>
      </div>
    </ProveedorAgregar>
  );
}
