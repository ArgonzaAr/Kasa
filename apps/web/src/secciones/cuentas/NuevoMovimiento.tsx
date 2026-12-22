"use client";
import { Suspense, useId, useState, type FormEvent } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  claveDia, LARGO_NOTA_MOVIMIENTO_CUENTA, movimientoDeCuentaNuevo, nombreCuenta, validarMovimientoCuenta, type BorradorMovimientoCuenta,
} from "@kasa/compartido/dominio";
import { nuevoId, registrarMovimientoCuenta } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto } from "@/componentes/Estados";
import { supabase } from "@/lib/supabase";
import f from "../finanzas/finanzas.module.css";
import { dejarAviso, useAdulto, useCuenta } from "./datos";

const TITULOS = { deposito: "Depósito", retiro: "Retiro", transferencia: "Transferir" } as const;

/** Depósito, retiro o transferencia (RF-35). */
export function NuevoMovimiento() {
  return <Suspense><Pantalla /></Suspense>;
}

function Pantalla() {
  const { id } = useParams<{ id: string }>();
  const t = useSearchParams().get("tipo");
  const tipo: BorradorMovimientoCuenta["tipo"] = t === "retiro" || t === "transferencia" ? t : "deposito";
  const adulto = useAdulto();
  const [vuelta, setVuelta] = useState(0);
  if (!adulto) return null;
  return <Cargar key={`${id}-${tipo}-${vuelta}`} cuentaId={id} familiaId={adulto.familiaId} tipo={tipo} alTerminar={() => setVuelta((v) => v + 1)} />;
}

function Cargar({ cuentaId, familiaId, tipo, alTerminar }: { cuentaId: string; familiaId: string; tipo: BorradorMovimientoCuenta["tipo"]; alTerminar: () => void }) {
  const router = useRouter();
  const { leido, error, recargar } = useCuenta(cuentaId, familiaId);
  const [id] = useState(nuevoId);
  const [campos, setCampos] = useState(() => movimientoDeCuentaNuevo(tipo, claveDia(new Date())));
  const [mas, setMas] = useState(false);
  const [fechaElegida, setFechaElegida] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const idMas = useId();
  const idDestino = useId();
  const cambiar = (x: Partial<BorradorMovimientoCuenta>) => setCampos((p) => ({ ...p, ...x }));
  const salir = () => {
    alTerminar();
    router.push(`/finanzas/cuentas/${cuentaId}`);
  };

  if (!leido?.cuenta) {
    return <div className={f.angosta}>{error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={2} etiqueta="Cargando la cuenta" />}</div>;
  }
  const destinos = leido.cuentas.filter((c) => c.id !== cuentaId);

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const p = validarMovimientoCuenta(borrador, hoy, cuentaId);
    setProblema(p);
    if (p) return;
    setGuardando(true);
    try {
      await registrarMovimientoCuenta(supabase(), { id, cuentaId, borrador, hoy });
      dejarAviso(tipo === "transferencia" ? "Transferencia guardada" : "Movimiento guardado");
      salir();
    } catch (e) {
      setProblema((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className={f.angosta}>
      <header>
        <h1 className={f.titulo}>{TITULOS[tipo]}</h1>
        <p className={f.ayuda}>{tipo === "transferencia" ? `Desde ${nombreCuenta(leido.cuenta)}` : nombreCuenta(leido.cuenta)}</p>
      </header>
      <form className={estilos.campos} onSubmit={guardar} noValidate>
        <Campo etiqueta="Monto" inputMode="decimal" autoComplete="off" placeholder="0.00" value={campos.monto} onChange={(e) => cambiar({ monto: e.target.value })} />
        {tipo === "transferencia" ? (
          <div className={estilos.campo}>
            <label htmlFor={idDestino} className={estilos.etiqueta}>A qué cuenta</label>
            <select id={idDestino} className={estilos.entrada} value={campos.destinoId} onChange={(e) => cambiar({ destinoId: e.target.value })}>
              <option value="">Elige una cuenta</option>
              {destinos.map((c) => <option key={c.id} value={c.id}>{nombreCuenta(c)}</option>)}
            </select>
            {destinos.length === 0 ? <span className={estilos.ayuda}>Agrega otra cuenta para poder transferir.</span> : null}
          </div>
        ) : null}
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
            <Campo etiqueta="Nota (opcional)" value={campos.nota} maxLength={LARGO_NOTA_MOVIMIENTO_CUENTA} autoComplete="off" onChange={(e) => cambiar({ nota: e.target.value })} />
          </div>
        ) : null}
        <AvisoError mensaje={problema} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={guardando}>Guardar</Boton>
          <Boton type="button" secundario onClick={salir} disabled={guardando}>Cancelar</Boton>
        </div>
      </form>
    </div>
  );
}
