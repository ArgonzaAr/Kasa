import Link from "next/link";
import { textoSaldo, type Saldo } from "@kasa/compartido/dominio";
import type { Persona } from "@kasa/compartido/datos";
import s from "./saldos.module.css";

/**
 * "Ana le debe $200.00 a Luis", con Registrar pago, que abre el formulario ya lleno. Quien ya
 * salió de la familia se nombra igual y se dice que ya no está.
 */
export function FilaSaldo({ saldo, yo, personas, actuales }:
  { saldo: Saldo; yo: string; personas: Map<string, Persona>; actuales: ReadonlySet<string> }) {
  const texto = textoSaldo(saldo, yo, personas);
  const salieron = [saldo.debeId, saldo.acreedorId].filter((id) => !actuales.has(id)).map((id) => personas.get(id)?.nombre || "Alguien");
  return (
    <li className={s.fila}>
      <span className={s.filaTexto}>
        <span className={s.filaTitulo}>{texto}</span>
        {salieron.length ? <span className={s.filaDetalle}>{salieron.join(" y ")} ya no está en la familia</span> : null}
      </span>
      <Link className={s.pagar} href={`/finanzas/saldos/nuevo?paga=${saldo.debeId}&recibe=${saldo.acreedorId}`} aria-label={`Registrar pago. ${texto}`}>
        Registrar pago
      </Link>
    </li>
  );
}
