"use client";
import { useId } from "react";
import { centavosDesdeTexto, dinero, formatear } from "@kasa/compartido/dinero";
import {
  FORMAS_DIVISION, calcularPartes, cambiarParticipante, textoSumaPorcentajes, type BorradorDivision, type FormaDivision,
} from "@kasa/compartido/dominio";
import { Segmentado } from "@/componentes/Opciones";
import { estilos } from "@/componentes/Formulario";
import f from "./finanzas.module.css";

interface Props {
  valor: BorradorDivision;
  alCambiar: (d: BorradorDivision) => void;
  /** Quienes se pueden elegir, en el orden en que se muestran: los adultos y quien ya estaba aunque haya salido. */
  personas: { id: string; nombre: string }[];
  monto: string;
  pagoId: string;
}

/**
 * Dividir un gasto (RF-37): No dividir, Partes iguales o Por porcentaje, entre quiénes y, al
 * lado de cada quien, su parte ya calculada. Las partes que se guardan las calcula la base.
 */
export function CampoDivision({ valor, alCambiar, personas, monto, pagoId }: Props) {
  const idSuma = useId();
  const orden = personas.map((p) => p.id);
  const centavos = centavosDesdeTexto(monto) ?? 0;
  const partes = calcularPartes(centavos, pagoId, valor);

  function cambiarForma(forma: FormaDivision) {
    if (forma === "ninguna") return alCambiar({ ...valor, forma });
    // Al empezar a dividir, quien pagó viene marcado.
    const usuarios = valor.usuarios.length > 0 ? valor.usuarios : orden.filter((u) => u === pagoId);
    alCambiar({ ...valor, forma, usuarios });
  }

  return (
    <fieldset className={f.division}>
      <legend className={estilos.etiqueta}>Dividir</legend>
      <Segmentado etiqueta="Forma de dividir" valor={valor.forma} alCambiar={cambiarForma}
        opciones={FORMAS_DIVISION.map((x) => ({ valor: x.forma, texto: x.nombre }))} />
      {valor.forma === "ninguna" ? null : (
        <>
          <ul className={f.participantes} aria-label="Entre quiénes">
            {personas.map((p) => {
              const elegido = valor.usuarios.includes(p.id);
              const parte = partes?.find((x) => x.usuarioId === p.id);
              return (
                <li key={p.id} className={f.participante}>
                  <label className={f.participanteNombre}>
                    <input type="checkbox" checked={elegido} onChange={(e) => alCambiar(cambiarParticipante(valor, p.id, e.target.checked, orden))} />
                    {p.nombre}
                  </label>
                  {elegido && valor.forma === "porcentaje" ? (
                    <span className={f.porcentaje}>
                      <input className={estilos.entrada} inputMode="numeric" autoComplete="off" aria-label={`Porcentaje de ${p.nombre}`}
                        aria-describedby={idSuma} value={valor.porcentajes[p.id] ?? ""}
                        onChange={(e) => alCambiar({ ...valor, porcentajes: { ...valor.porcentajes, [p.id]: e.target.value } })} />
                      <span aria-hidden="true">%</span>
                    </span>
                  ) : null}
                  <span className={f.parte}>{elegido && parte ? formatear(dinero(parte.parteCentavos)) : ""}</span>
                </li>
              );
            })}
          </ul>
          {valor.forma === "porcentaje" ? <p id={idSuma} className={estilos.ayuda} role="status">{textoSumaPorcentajes(valor)}</p> : null}
          {valor.usuarios.length < 2 ? <p className={estilos.ayuda}>Elige al menos a dos personas.</p> : null}
        </>
      )}
    </fieldset>
  );
}
