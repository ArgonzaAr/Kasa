import type { ReactNode } from "react";
import { MarcoNotas } from "@/secciones/notas/MarcoNotas";

/** Tus notas al lado de la nota abierta en `/notas` y `/notas/<id>` (SPEC 19). */
export default function LayoutNotas({ children }: { children: ReactNode }) {
  return <MarcoNotas>{children}</MarcoNotas>;
}
