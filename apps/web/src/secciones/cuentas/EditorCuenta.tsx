"use client";
import { useState, type FormEvent } from "react";
import { validarCuenta, type BorradorCuenta } from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";

/** Formulario de una cuenta compartida (RF-34). Nunca pide más que los últimos 4 dígitos. */
export function EditorCuenta({ inicial, textoGuardar, alGuardar, alCancelar }:
  { inicial: BorradorCuenta; textoGuardar: string; alGuardar: (b: BorradorCuenta) => Promise<void>; alCancelar: () => void }) {
  const [campos, setCampos] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (x: Partial<BorradorCuenta>) => setCampos((p) => ({ ...p, ...x }));

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const problema = validarCuenta(campos);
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
      <Campo etiqueta="Nombre" value={campos.nombre} maxLength={40} placeholder="Por ejemplo: Nómina" autoComplete="off"
        onChange={(e) => cambiar({ nombre: e.target.value })} />
      <Campo etiqueta="Banco (opcional)" value={campos.banco} maxLength={40} autoComplete="off" onChange={(e) => cambiar({ banco: e.target.value })} />
      <Campo etiqueta="Últimos 4 dígitos (opcional)" value={campos.ultimos4} inputMode="numeric" maxLength={4} autoComplete="off"
        ayuda="Solo los últimos 4. Nunca pongas el número completo ni la CLABE."
        onChange={(e) => cambiar({ ultimos4: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
      <Campo etiqueta="Saldo inicial" value={campos.saldoInicial} inputMode="decimal" placeholder="0.00" autoComplete="off"
        onChange={(e) => cambiar({ saldoInicial: e.target.value })} />
      <Campo etiqueta="Meta (opcional)" value={campos.meta} inputMode="decimal" placeholder="0.00" autoComplete="off"
        ayuda="Cuánto quieren juntar en esta cuenta, por ejemplo para las vacaciones."
        onChange={(e) => cambiar({ meta: e.target.value })} />
      <AvisoError mensaje={error} />
      <div className={estilos.acciones}>
        <Boton type="submit" cargando={guardando}>{textoGuardar}</Boton>
        <Boton type="button" secundario onClick={alCancelar} disabled={guardando}>Cancelar</Boton>
      </div>
    </form>
  );
}
