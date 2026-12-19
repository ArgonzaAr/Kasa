import Link from "next/link";
import f from "./finanzas.module.css";

const LADOS = [
  { clave: "casa", texto: "De la casa", ruta: "/finanzas" },
  { clave: "mio", texto: "Mío", ruta: "/finanzas/personal" },
] as const;

/** Cambia entre los gastos de la casa y lo personal (SPEC 13). Solo para adultos. Son páginas distintas, así que son enlaces. */
export function ControlFinanzas({ actual }: { actual: (typeof LADOS)[number]["clave"] }) {
  return (
    <nav className={f.control} aria-label="Qué finanzas ver">
      {LADOS.map((l) => (
        <Link key={l.clave} className={f.lado} href={l.ruta} aria-current={l.clave === actual ? "page" : undefined}>{l.texto}</Link>
      ))}
    </nav>
  );
}
