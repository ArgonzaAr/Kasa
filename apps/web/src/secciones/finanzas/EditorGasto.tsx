"use client";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import {
  claveDia, esAdulto, LARGO_NOTA_GASTO, NOMBRE_SIN_CATEGORIA, resumenDivision, TODA_LA_CASA, validarDivision, validarGasto,
  nombreCuenta, type BorradorDivision, type BorradorGasto, type Categoria, type CuentaCompartida, type Rol,
} from "@kasa/compartido/dominio";
import type { Integrante } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { CampoDivision } from "./CampoDivision";
import f from "./finanzas.module.css";

interface Props {
  inicial: BorradorGasto;
  rol: Rol;
  yo: string;
  categorias: Categoria[];
  integrantes: Integrante[];
  /** Nombre de quien pagó si ya no es una opción (salió de la familia, o es un Menor que lo registró). */
  nombrar: (id: string) => string;
  /** Al editar, lo opcional se ve desde el principio. */
  editando?: boolean;
  textoGuardar: string;
  /** Cómo se divide al abrir (SPEC 08). Sin ella, no se ofrece dividir (un Menor). */
  division?: BorradorDivision;
  /** Las cuentas compartidas (SPEC 10). Sin ellas, o si el borrador no trae cuenta, no se ofrece Desde qué cuenta. */
  cuentas?: CuentaCompartida[];
  /** `hoy` es el día del dispositivo al guardar. */
  alGuardar: (b: BorradorGasto, hoy: string, division?: BorradorDivision) => Promise<void>;
  alCancelar: () => void;
}

/** Formulario de un gasto (nuevo o editado). Solo el monto es obligatorio. Si guardar falla, lo escrito se queda. */
export function EditorGasto({ inicial, rol, yo, categorias, integrantes, nombrar, editando = false, textoGuardar, division: divisionInicial, cuentas = [], alGuardar, alCancelar }: Props) {
  const [campos, setCampos] = useState(inicial);
  const [division, setDivision] = useState(divisionInicial);
  const [mas, setMas] = useState(editando);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Mientras no se elija otra, la fecha es la de hoy, aunque el formulario lleve abierto desde ayer.
  const [fechaElegida, setFechaElegida] = useState(editando);
  const idMas = useId();
  const cambiar = (x: Partial<BorradorGasto>) => setCampos((prev) => ({ ...prev, ...x }));
  const adulto = esAdulto(rol);

  const opcion = (i: Integrante) => ({ valor: i.id, texto: i.id === yo ? "Yo" : i.nombre });
  const pagan = integrantes.filter((i) => esAdulto(i.rol)).map(opcion);
  if (!pagan.some((o) => o.valor === inicial.pagoUsuarioId)) pagan.push({ valor: inicial.pagoUsuarioId, texto: nombrar(inicial.pagoUsuarioId) });
  const para = [{ valor: "", texto: TODA_LA_CASA }, ...integrantes.map(opcion)];
  const quien = inicial.beneficiarioId;
  if (quien && !para.some((o) => o.valor === quien)) para.push({ valor: quien, texto: nombrar(quien) });
  const menor = integrantes.find((i) => i.id === campos.beneficiarioId && i.rol === "menor");
  // Se divide entre adultos; quien ya estaba en la división y salió de la familia se conserva.
  const dividen = integrantes.filter((i) => esAdulto(i.rol)).map((i) => ({ id: i.id, nombre: i.id === yo ? "Yo" : i.nombre }));
  for (const u of divisionInicial?.usuarios ?? []) if (!dividen.some((p) => p.id === u)) dividen.push({ id: u, nombre: nombrar(u) });
  const nombres = new Map(dividen.map((p) => [p.id, { nombre: p.nombre }]));
  const resumen = division && adulto ? resumenDivision(division, yo, nombres) : null;

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const problema = validarGasto(borrador, hoy) ?? (division && adulto ? validarDivision(division) : null);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(borrador, hoy, adulto ? division : undefined);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className={estilos.campos} onSubmit={guardar} noValidate>
      <Campo etiqueta="Monto" inputMode="decimal" autoComplete="off" placeholder="0.00" value={campos.monto} onChange={(e) => cambiar({ monto: e.target.value })} />
      <Elegir etiqueta="Categoría" valor={campos.categoriaId ?? ""} alCambiar={(v) => cambiar({ categoriaId: v || null })}
        opciones={[
          ...categorias.map((c) => ({ valor: c.id, texto: c.nombre })),
          ...(inicial.categoriaId ? [] : [{ valor: "", texto: NOMBRE_SIN_CATEGORIA }]),
        ]} />
      {adulto ? <Elegir etiqueta="Quién pagó" valor={campos.pagoUsuarioId} opciones={pagan} alCambiar={(pagoUsuarioId) => cambiar({ pagoUsuarioId })} /> : null}

      <button type="button" className={f.enlace} aria-expanded={mas} aria-controls={mas ? idMas : undefined} onClick={() => setMas(!mas)}>
        {mas ? "Menos opciones" : "Más opciones"}
      </button>
      {/* Lo que se propone dividir se ve sin abrir Más opciones (RF-37). */}
      {resumen && !mas ? <p className={estilos.ayuda} role="status">{resumen}</p> : null}
      {mas ? (
        <div id={idMas} className={estilos.campos}>
          <Campo etiqueta="Fecha" type="date" max={claveDia(new Date())} value={fechaElegida ? campos.fecha : claveDia(new Date())}
            onChange={(e) => {
              setFechaElegida(true);
              cambiar({ fecha: e.target.value });
            }} />
          {adulto ? (
            <Elegir etiqueta="Para quién" valor={campos.beneficiarioId ?? ""} opciones={para} alCambiar={(v) => cambiar({ beneficiarioId: v || null })}
              ayuda={menor ? `${menor.nombre} podrá ver este gasto.` : undefined} />
          ) : null}
          {adulto && campos.cuentaId !== undefined && cuentas.length > 0 ? (
            <Elegir etiqueta="Desde qué cuenta" valor={campos.cuentaId ?? ""} alCambiar={(v) => cambiar({ cuentaId: v || null })}
              opciones={[{ valor: "", texto: "Ninguna" }, ...cuentas.map((c) => ({ valor: c.id, texto: nombreCuenta(c) }))]} />
          ) : null}
          {division && adulto ? (
            <CampoDivision valor={division} alCambiar={setDivision} personas={dividen} monto={campos.monto} pagoId={campos.pagoUsuarioId} />
          ) : null}
          <Campo etiqueta="Nota (opcional)" value={campos.nota} maxLength={LARGO_NOTA_GASTO} placeholder="Por ejemplo: Súper de la semana"
            autoComplete="off" onChange={(e) => cambiar({ nota: e.target.value })} />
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

function Elegir({ etiqueta, valor, opciones, alCambiar, ayuda }:
  { etiqueta: string; valor: string; opciones: { valor: string; texto: string }[]; alCambiar: (v: string) => void; ayuda?: ReactNode }) {
  const id = useId();
  return (
    <div className={estilos.campo}>
      <label htmlFor={id} className={estilos.etiqueta}>{etiqueta}</label>
      <select id={id} className={estilos.entrada} value={valor} onChange={(e) => alCambiar(e.target.value)}>
        {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
      </select>
      {ayuda ? <span className={estilos.ayuda} role="status">{ayuda}</span> : null}
    </div>
  );
}
