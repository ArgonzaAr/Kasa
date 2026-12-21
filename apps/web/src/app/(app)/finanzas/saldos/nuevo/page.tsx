import { estilos } from "@/componentes/Formulario";
import { NuevaLiquidacion } from "@/secciones/saldos/NuevaLiquidacion";

/** Registrar un pago entre dos personas (SPEC 08). */
export default function NuevoPago() {
  return <main className={estilos.pagina}><NuevaLiquidacion /></main>;
}
