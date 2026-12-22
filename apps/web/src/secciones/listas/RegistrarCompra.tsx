"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  borradorDeCompra, claveDia, compraPendiente, divisionPropuesta, esAdulto, puedeRegistrarCompra, textoArticulosALigar,
  type Categoria, type CompraPendiente, type Rol,
} from "@kasa/compartido/dominio";
import {
  leerDivisionPredeterminada, listarArticulos, listarCategorias, listarIntegrantes, nuevoId, obtenerLista, registrarCompra,
  type Integrante, type Lista,
} from "@kasa/compartido/datos";
import { estilos } from "@/componentes/Formulario";
import { BannerError, Esqueleto, EstadoVacio } from "@/componentes/Estados";
import { useCuenta } from "@/lib/cuenta";
import { supabase } from "@/lib/supabase";
import { useAlDia } from "@/secciones/finanzas/datos";
import { EditorGasto } from "@/secciones/finanzas/EditorGasto";
import f from "@/secciones/finanzas/finanzas.module.css";
import { dejarCompraRegistrada } from "./compra";

interface Leido {
  lista: Lista | null;
  /** Lo tachado sin ligar al abrir el formulario: es lo que se liga, aunque después cambie. */
  compra: CompraPendiente | null;
  categorias: Categoria[];
  integrantes: Integrante[];
  predeterminada: unknown;
}

/** Registrar la compra de una lista como gasto (RF-49): el formulario de gasto ya lleno. */
export function RegistrarCompra() {
  const { id } = useParams<{ id: string }>();
  const { sesion, familia } = useCuenta();
  // Con cacheComponents la página se oculta en lugar de desmontarse: cambiar la key al
  // guardar o cancelar deja el formulario nuevo, con lo tachado de ese momento, para la próxima vez.
  const [vuelta, setVuelta] = useState(0);
  if (!sesion || !familia) return null;
  return <Contenido key={`${id}-${vuelta}`} listaId={id} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol}
    alTerminar={() => setVuelta((v) => v + 1)} />;
}

function Contenido({ listaId, yo, familiaId, rol, alTerminar }: { listaId: string; yo: string; familiaId: string; rol: Rol; alTerminar: () => void }) {
  const router = useRouter();
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el gasto.
  const [id] = useState(nuevoId);
  const [leido, setLeido] = useState<Leido | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    // Solo la primera vez: lo que se liga es lo que había al abrir.
    if (leido) return;
    try {
      const [lista, articulos, categorias, integrantes, predeterminada] = await Promise.all([
        obtenerLista(supabase(), listaId), listarArticulos(supabase(), listaId), listarCategorias(supabase(), familiaId),
        listarIntegrantes(supabase(), familiaId), leerDivisionPredeterminada(supabase(), yo),
      ]);
      setLeido({ lista, compra: compraPendiente(articulos), categorias, integrantes, predeterminada });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [leido, listaId, familiaId, yo]);
  useAlDia(cargar);

  function volver() {
    alTerminar();
    router.push(`/listas/${listaId}`);
  }

  if (!leido) {
    return (
      <div className={f.angosta}>
        {error ? <BannerError mensaje={error} alReintentar={() => void cargar()} /> : <Esqueleto filas={3} etiqueta="Cargando la compra" />}
      </div>
    );
  }
  const { lista, compra } = leido;
  if (!lista || !compra || !puedeRegistrarCompra(rol, lista)) {
    return (
      <div className={f.angosta}>
        <Link className={f.regresar} href={`/listas/${listaId}`}>‹ La lista</Link>
        <EstadoVacio icono="listas" titulo="No hay compra que registrar"
          texto={lista && !puedeRegistrarCompra(rol, lista) ? "Solo un adulto registra como gasto una lista de Compras de la familia." : "Tacha lo que compraste y vuelve a intentarlo."}
          accion={{ texto: "Volver a la lista", href: `/listas/${listaId}` }} />
      </div>
    );
  }

  return (
    <div className={f.angosta}>
      <header>
        <h1 className={f.titulo}>Registrar como gasto</h1>
        <p className={estilos.ayuda}>{textoArticulosALigar(compra, lista.nombre)}</p>
      </header>
      <EditorGasto inicial={borradorDeCompra({ yo, nombreLista: lista.nombre, compra, categorias: leido.categorias, hoy: claveDia(new Date()) })}
        rol={rol} yo={yo} categorias={leido.categorias} integrantes={leido.integrantes} nombrar={() => "Yo"} textoGuardar="Guardar gasto"
        division={divisionPropuesta(leido.predeterminada, leido.integrantes.filter((i) => esAdulto(i.rol)).map((i) => i.id))}
        alCancelar={volver}
        alGuardar={async (borrador, hoy, division) => {
          await registrarCompra(supabase(), { id, familiaId, listaId, articulos: compra.articulos.map((a) => a.id), borrador, hoy, division });
          dejarCompraRegistrada(id);
          volver();
        }} />
    </div>
  );
}
