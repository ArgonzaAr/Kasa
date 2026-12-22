"use client";
import { Suspense, useId, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  avisoPagoDeMas, borradorLiquidacion, claveDia, personasParaPagar, validarLiquidacion, type BorradorLiquidacion,
} from "@kasa/compartido/dominio";
import { crearLiquidacion, nuevoId } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { supabase } from "@/lib/supabase";
import { dejarAviso, useAdulto, useSaldos, type SaldosLeidos } from "./datos";
import f from "../finanzas/finanzas.module.css";

/** Registrar un pago entre dos personas (RF-39). Desde Registrar pago viene lleno con el saldo de ese par. */
export function NuevaLiquidacion() {
  return <Suspense><Pantalla /></Suspense>;
}

function Pantalla() {
  const adulto = useAdulto();
  const params = useSearchParams();
  // Con cacheComponents la página se oculta en lugar de desmontarse: cambiar la key
  // al guardar o cancelar deja el formulario nuevo para la próxima vez.
  const [vuelta, setVuelta] = useState(0);
  if (!adulto) return null;
  const paga = params.get("paga");
  const recibe = params.get("recibe");
  return (
    <Cargar key={`${adulto.yo}-${paga}-${recibe}-${vuelta}`} {...adulto} paga={paga} recibe={recibe} alTerminar={() => setVuelta((v) => v + 1)} />
  );
}

function Cargar({ yo, familiaId, paga, recibe, alTerminar }:
  { yo: string; familiaId: string; paga: string | null; recibe: string | null; alTerminar: () => void }) {
  const router = useRouter();
  const { leido, error, recargar } = useSaldos(familiaId);
  function salir() {
    alTerminar();
    router.push("/finanzas/saldos");
  }
  return (
    <div className={f.angosta}>
      <h1 className={f.titulo}>Registrar pago</h1>
      {leido ? <Formulario yo={yo} familiaId={familiaId} leido={leido} paga={paga} recibe={recibe} alSalir={salir} />
        : error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={3} etiqueta="Cargando el formulario" />}
    </div>
  );
}

function Formulario({ yo, familiaId, leido, paga, recibe, alSalir }:
  { yo: string; familiaId: string; leido: SaldosLeidos; paga: string | null; recibe: string | null; alSalir: () => void }) {
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el pago ni el aviso.
  const [id] = useState(nuevoId);
  const [campos, setCampos] = useState<BorradorLiquidacion>(() => {
    const saldo = leido.saldos.find((x) => x.debeId === paga && x.acreedorId === recibe) ?? null;
    return borradorLiquidacion({ yo, hoy: claveDia(new Date()), saldo });
  });
  const [mas, setMas] = useState(false);
  const [fechaElegida, setFechaElegida] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const idMas = useId();
  const cambiar = (x: Partial<BorradorLiquidacion>) => setCampos((prev) => ({ ...prev, ...x }));

  const personas = personasParaPagar(leido.adultos, leido.saldos, leido.personas, yo).map((p) => ({ valor: p.id, texto: p.id === yo ? "Yo" : p.nombre }));
  const deMas = avisoPagoDeMas({ saldos: leido.saldos, borrador: campos, yo, personas: leido.personas });

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const problema = validarLiquidacion(borrador, hoy);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await crearLiquidacion(supabase(), { id, familiaId, borrador, hoy });
      dejarAviso("Pago registrado");
      alSalir();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className={estilos.campos} onSubmit={guardar} noValidate>
      <Elegir etiqueta="Quién pagó" valor={campos.pagaId} opciones={personas} alCambiar={(pagaId) => cambiar({ pagaId })} />
      <Elegir etiqueta="A quién" valor={campos.recibeId} opciones={[{ valor: "", texto: "Elige a alguien" }, ...personas]}
        alCambiar={(recibeId) => cambiar({ recibeId })} />
      <Campo etiqueta="Monto" inputMode="decimal" autoComplete="off" placeholder="0.00" value={campos.monto} onChange={(e) => cambiar({ monto: e.target.value })} />
      {deMas ? <p className={estilos.ayuda} role="status">{deMas}</p> : null}

      <button type="button" className={f.enlace} aria-expanded={mas} aria-controls={mas ? idMas : undefined} onClick={() => setMas(!mas)}>
        {mas ? "Menos opciones" : "Más opciones"}
      </button>
      {mas ? (
        <div id={idMas} className={estilos.campos}>
          <Campo etiqueta="Fecha" type="date" max={claveDia(new Date())} value={fechaElegida ? campos.fecha : claveDia(new Date())}
            onChange={(e) => {
              setFechaElegida(true);
              cambiar({ fecha: e.target.value });
            }} />
        </div>
      ) : null}

      <AvisoError mensaje={error} />
      <div className={estilos.acciones}>
        <Boton type="submit" cargando={guardando}>Registrar pago</Boton>
        <Boton type="button" secundario onClick={alSalir} disabled={guardando}>Cancelar</Boton>
      </div>
    </form>
  );
}

function Elegir({ etiqueta, valor, opciones, alCambiar }:
  { etiqueta: string; valor: string; opciones: { valor: string; texto: string }[]; alCambiar: (v: string) => void }) {
  const id = useId();
  return (
    <div className={estilos.campo}>
      <label htmlFor={id} className={estilos.etiqueta}>{etiqueta}</label>
      <select id={id} className={estilos.entrada} value={valor} onChange={(e) => alCambiar(e.target.value)}>
        {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
      </select>
    </div>
  );
}
