import type { ReactNode } from "react";
import { MarcoListas } from "@/secciones/listas/MarcoListas";

/** Tus listas al lado de la lista abierta en `/listas` y `/listas/<id>` (SPEC 18). */
export default function LayoutListas({ children }: { children: ReactNode }) {
  return <MarcoListas>{children}</MarcoListas>;
}
