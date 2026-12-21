import { router, type Href } from "expo-router";
import { Segmentado } from "../../componentes/Opciones";

type Lado = "casa" | "mio";

/**
 * Cambia entre los gastos de la casa y lo personal (SPEC 13). Solo para adultos. "Mío" se abre
 * encima de "De la casa", así que regresar o tocar la pestaña Finanzas vuelve a la casa.
 */
export function ControlFinanzas({ actual }: { actual: Lado }) {
  function ir(lado: Lado) {
    if (lado === actual) return;
    if (lado === "mio") router.push("/finanzas/personal" as Href);
    else router.dismissTo("/finanzas" as Href);
  }
  return (
    <Segmentado<Lado> etiqueta="Qué finanzas ver" valor={actual} alCambiar={ir}
      opciones={[{ valor: "casa", texto: "De la casa" }, { valor: "mio", texto: "Mío" }]} />
  );
}
