"use client";
import { useId, useState, type FormEvent } from "react";
import {
  CATEGORIAS_PERSONALES, claveDia, conTipo, LARGO_NOTA_MOVIMIENTO, nombreTipoMovimiento, validarMovimiento,
  type BorradorMovimiento, type TipoMovimiento,
} from "@kasa/compartido/dominio";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { Segmentado } from "@/componentes/Opciones";
import p from "../finanzas/finanzas.module.css";

interface Props {
  inicial: BorradorMovimiento;
  /** Al editar, lo opcional se ve desde el principio. */
  editando?: boolean;
  textoGuardar: string;
  /** `hoy` es el día del dispositivo al guardar. */
  alGuardar: (b: BorradorMovimiento, hoy: string) => Promise<void>;
  alCancelar: () => void;
}

/** Formulario de un movimiento (nuevo o editado). Solo el monto es obligatorio. Si guardar falla, lo escrito se queda. */
export function EditorMovimiento({ inicial, editando = false, textoGuardar, alGuardar, alCancelar }: Props) {
  const [campos, setCampos] = useState(inicial);
  const [mas, setMas] = useState(editando);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Mientras no se elija otra, la fecha es la de hoy, aunque el formulario lleve abierto desde ayer.
  const [fechaElegida, setFechaElegida] = useState(editando);
  const id = useId();
  const cambiar = (x: Partial<BorradorMovimiento>) => setCampos((prev) => ({ ...prev, ...x }));

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const problema = validarMovimiento(borrador, hoy);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(borrador, hoy);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className={estilos.campos} onSubmit={guardar} noValidate>
      <Segmentado<TipoMovimiento> etiqueta="Gasto o ingreso" valor={campos.tipo} alCambiar={(tipo) => setCampos((prev) => conTipo(prev, tipo))}
        opciones={(["gasto", "ingreso"] as const).map((t) => ({ valor: t, texto: nombreTipoMovimiento[t] }))} />
      <Campo etiqueta="Monto" inputMode="decimal" autoComplete="off" placeholder="0.00" value={campos.monto} onChange={(e) => cambiar({ monto: e.target.value })} />
      <div className={estilos.campo}>
        <label htmlFor={`${id}-categoria`} className={estilos.etiqueta}>Categoría</label>
        <select id={`${id}-categoria`} className={estilos.entrada} value={campos.categoria} onChange={(e) => cambiar({ categoria: e.target.value })}>
          {CATEGORIAS_PERSONALES[campos.tipo].map((c) => <option key={c.clave} value={c.clave}>{c.nombre}</option>)}
        </select>
      </div>

      <button type="button" className={p.enlace} aria-expanded={mas} aria-controls={mas ? `${id}-mas` : undefined} onClick={() => setMas(!mas)}>
        {mas ? "Menos opciones" : "Más opciones"}
      </button>
      {mas ? (
        <div id={`${id}-mas`} className={estilos.campos}>
          <Campo etiqueta="Fecha" type="date" max={claveDia(new Date())} value={fechaElegida ? campos.fecha : claveDia(new Date())}
            onChange={(e) => {
              setFechaElegida(true);
              cambiar({ fecha: e.target.value });
            }} />
          <Campo etiqueta="Nota (opcional)" value={campos.nota} maxLength={LARGO_NOTA_MOVIMIENTO} autoComplete="off"
            onChange={(e) => cambiar({ nota: e.target.value })} />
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
