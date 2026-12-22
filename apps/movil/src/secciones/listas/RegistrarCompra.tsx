import { useCallback, useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import {
  borradorDeCompra, claveDia, compraPendiente, divisionPropuesta, esAdulto, puedeRegistrarCompra, textoArticulosALigar,
  type Categoria, type CompraPendiente, type Rol,
} from "@kasa/compartido/dominio";
import {
  leerDivisionPredeterminada, listarArticulos, listarCategorias, listarIntegrantes, nuevoId, obtenerLista, registrarCompra,
  type Integrante, type Lista,
} from "@kasa/compartido/datos";
import { BannerError, Esqueleto, EstadoVacio } from "../../componentes/Estados";
import { Pantalla } from "../../componentes/Pantalla";
import { useFamilia } from "../../datos/familia";
import { useSesion } from "../../datos/sesion";
import { supabase } from "../../datos/supabase";
import { useTema, familia as fuente } from "../../tema";
import { useAlDia } from "../finanzas/datos";
import { EditorGasto } from "../finanzas/EditorGasto";
import { dejarCompraRegistrada } from "./compra";

interface Leido {
  lista: Lista | null;
  /** Lo tachado sin ligar al abrir el formulario: es lo que se liga, aunque después cambie. */
  compra: CompraPendiente | null;
  categorias: Categoria[];
  integrantes: Integrante[];
  predeterminada: unknown;
}

/** Regresa a la lista dentro de la pila de Listas. */
const irALista = (id: string) => router.dismissTo(`/listas/${id}` as Href);

/** Registrar la compra de una lista como gasto (RF-49): el formulario de gasto ya lleno. Igual que en web. */
export function RegistrarCompra() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  return (
    <Pantalla titulo="Registrar como gasto" enPestana>
      {sesion && familia ? <Contenido key={id} listaId={id} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} /> : null}
    </Pantalla>
  );
}

function Contenido({ listaId, yo, familiaId, rol }: { listaId: string; yo: string; familiaId: string; rol: Rol }) {
  const { colores } = useTema();
  // Un id por formulario: volver a tocar Guardar después de un error no duplica el gasto.
  const [id] = useState(nuevoId);
  const [leido, setLeido] = useState<Leido | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    // Solo la primera vez: lo que se liga es lo que había al abrir.
    if (leido) return;
    try {
      const [lista, articulos, categorias, integrantes, predeterminada] = await Promise.all([
        obtenerLista(supabase, listaId), listarArticulos(supabase, listaId), listarCategorias(supabase, familiaId),
        listarIntegrantes(supabase, familiaId), leerDivisionPredeterminada(supabase, yo),
      ]);
      setLeido({ lista, compra: compraPendiente(articulos), categorias, integrantes, predeterminada });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [leido, listaId, familiaId, yo]);
  useAlDia(cargar);

  if (!leido) {
    return error ? <BannerError mensaje={error} alReintentar={() => void cargar()} /> : <Esqueleto filas={3} etiqueta="Cargando la compra" />;
  }
  const { lista, compra } = leido;
  if (!lista || !compra || !puedeRegistrarCompra(rol, lista)) {
    return (
      <EstadoVacio icono="listas" titulo="No hay compra que registrar"
        texto={lista && !puedeRegistrarCompra(rol, lista) ? "Solo un adulto registra como gasto una lista de Compras de la familia." : "Tacha lo que compraste y vuelve a intentarlo."}
        accion={{ texto: "Volver a la lista", alPresionar: () => irALista(listaId) }} />
    );
  }

  return (
    <>
      <Text style={{ fontFamily: fuente.normal, fontSize: 16, lineHeight: 23, color: colores.secundario }}>{textoArticulosALigar(compra, lista.nombre)}</Text>
      <EditorGasto inicial={borradorDeCompra({ yo, nombreLista: lista.nombre, compra, categorias: leido.categorias, hoy: claveDia(new Date()) })}
        rol={rol} yo={yo} categorias={leido.categorias} integrantes={leido.integrantes} nombrar={() => "Yo"} textoGuardar="Guardar gasto"
        division={divisionPropuesta(leido.predeterminada, leido.integrantes.filter((i) => esAdulto(i.rol)).map((i) => i.id))}
        alCancelar={() => irALista(listaId)}
        alGuardar={async (borrador, hoy, division) => {
          await registrarCompra(supabase, { id, familiaId, listaId, articulos: compra.articulos.map((a) => a.id), borrador, hoy, division });
          dejarCompraRegistrada(id);
          irALista(listaId);
        }} />
    </>
  );
}
