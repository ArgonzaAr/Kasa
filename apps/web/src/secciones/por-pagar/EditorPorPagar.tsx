"use client";
import { useId, useState, type FormEvent } from "react";
import { AVISOS_PAGO, LARGO_NOMBRE_POR_PAGAR, REPETICIONES, validarCuentaPorPagar, type BorradorCuentaPorPagar, type Repeticion } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import f from "../finanzas/finanzas.module.css";

/** Formulario de una cuenta por pagar (RF-30): Nombre, Monto y Fecha límite; Repetir y Avisar en Más opciones. */
export function EditorPorPagar({ inicial, editando = false, textoGuardar, alGuardar, alCancelar }:
  { inicial: BorradorCuentaPorPagar; editando?: boolean; textoGuardar: string; alGuardar: (b: BorradorCuentaPorPagar) => Promise<void>; alCancelar: () => void }) {
  const [campos, setCampos] = useState(inicial);
  const [mas, setMas] = useState(editando);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const idMas = useId();
  const idRepetir = useId();
  const idAvisar = useId();
  const cambiar = (x: Partial<BorradorCuentaPorPagar>) => setCampos((p) => ({ ...p, ...x }));

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const problema = validarCuentaPorPagar(campos);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(campos);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className={estilos.campos} onSubmit={guardar} noValidate>
      <Campo etiqueta="Nombre" value={campos.nombre} maxLength={LARGO_NOMBRE_POR_PAGAR} placeholder="Por ejemplo: Luz" autoComplete="off"
        onChange={(e) => cambiar({ nombre: e.target.value })} />
      <Campo etiqueta="Monto" inputMode="decimal" placeholder="0.00" autoComplete="off" value={campos.monto} onChange={(e) => cambiar({ monto: e.target.value })} />
      <Campo etiqueta="Fecha límite" type="date" value={campos.fechaLimite} onChange={(e) => cambiar({ fechaLimite: e.target.value })} />
      <button type="button" className={f.enlace} aria-expanded={mas} aria-controls={mas ? idMas : undefined} onClick={() => setMas(!mas)}>
        {mas ? "Menos opciones" : "Más opciones"}
      </button>
      {mas ? (
        <div id={idMas} className={estilos.campos}>
          <div className={estilos.campo}>
            <label htmlFor={idRepetir} className={estilos.etiqueta}>Repetir</label>
            <select id={idRepetir} className={estilos.entrada} value={campos.regla ?? ""} onChange={(e) => cambiar({ regla: (e.target.value || null) as Repeticion | null })}>
              {REPETICIONES.map((r) => <option key={r.texto} value={r.valor ?? ""}>{r.texto}</option>)}
            </select>
          </div>
          <div className={estilos.campo}>
            <label htmlFor={idAvisar} className={estilos.etiqueta}>Avisar</label>
            <select id={idAvisar} className={estilos.entrada} value={campos.avisoDias ?? ""} onChange={(e) => cambiar({ avisoDias: e.target.value === "" ? null : Number(e.target.value) })}>
              {AVISOS_PAGO.map((a) => <option key={a.texto} value={a.valor ?? ""}>{a.texto}</option>)}
            </select>
            <span className={estilos.ayuda}>El aviso llega a los adultos de la familia a las 9:00.</span>
          </div>
        </div>
      ) : null}
      <AvisoError mensaje={error} />
      <div className={estilos.acciones}>
        <Boton type="submit" cargando={guardando}>{textoGuardar}</Boton>
        <Boton type="button" secundario onClick={alCancelar} disabled={guardando}>Cancelar</Boton>
      </div>
    </form>
  );
}
