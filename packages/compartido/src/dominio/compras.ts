/**
 * Registrar la compra de una lista como gasto (RF-49, RN-17, SPEC 09), igual en móvil y web.
 * Qué artículos entran, el formulario ya lleno y sus textos. Crear el gasto y ligar los
 * artículos lo hace la base (`registrar_compra`), en una sola transacción.
 */
import type { BorradorGasto, Categoria } from "./gastos";
import { LARGO_NOTA_GASTO, textoMonto } from "./gastos";
import { listaNombres } from "./division";
import { importeArticulo, type ArticuloConPrecio } from "./listas";
import { esAdulto, type Rol } from "./roles";

export interface CompraPendiente {
  /** Los tachados sin ligar, en el orden de la lista. */
  articulos: { id: string; texto: string }[];
  /** Lo mismo que `totalTachados`: lo que tiene precio. */
  totalCentavos: number;
}

/** Lo que se registraría ahora, o null si no hay nada tachado sin ligar. */
export function compraPendiente(articulos: readonly (ArticuloConPrecio & { id: string; texto: string })[]): CompraPendiente | null {
  const pendientes = articulos.filter((a) => a.hecho && !a.gastoId);
  if (pendientes.length === 0) return null;
  return {
    articulos: pendientes.map(({ id, texto }) => ({ id, texto })),
    totalCentavos: pendientes.reduce((t, a) => t + (importeArticulo(a) ?? 0), 0),
  };
}

/** Solo un adulto, y solo en una lista de Compras de la familia (RN-17). */
export const puedeRegistrarCompra = (rol: Rol | null | undefined, lista: { tipo: string; visibilidad: string }): boolean =>
  esAdulto(rol) && lista.tipo === "compras" && lista.visibilidad === "familiar";

/**
 * El formulario ya lleno (RF-49): el total de lo tachado, Comida (u Otros), pagué yo, hoy,
 * para toda la casa y el nombre de la lista como nota. Sin precios, el monto queda vacío.
 */
export function borradorDeCompra(o: { yo: string; nombreLista: string; compra: CompraPendiente; categorias: readonly Categoria[]; hoy: string }): BorradorGasto {
  const categoria = o.categorias.find((c) => c.nombre === "Comida") ?? o.categorias.find((c) => c.nombre === "Otros");
  return {
    monto: o.compra.totalCentavos > 0 ? textoMonto(o.compra.totalCentavos) : "",
    categoriaId: categoria?.id ?? null,
    pagoUsuarioId: o.yo,
    beneficiarioId: null,
    fecha: o.hoy,
    nota: o.nombreLista.slice(0, LARGO_NOTA_GASTO),
  };
}

const articulos = (n: number) => (n === 1 ? "1 artículo" : `${n} artículos`);

/** "Se ligarán 5 artículos de Súper: Leche, Pan, Huevo y 2 más". Hasta cuatro, se nombran todos. */
export function textoArticulosALigar(compra: CompraPendiente, nombreLista: string): string {
  const n = compra.articulos.length;
  const textos = compra.articulos.map((a) => a.texto);
  const nombres = n <= 4 ? listaNombres(textos) : `${textos.slice(0, 3).join(", ")} y ${n - 3} más`;
  return `${n === 1 ? "Se ligará" : "Se ligarán"} ${articulos(n)} de ${nombreLista}: ${nombres}`;
}

/** "De la lista Súper: 5 artículos", en el detalle del gasto. */
export const textoDeLaLista = (nombreLista: string, cantidad: number): string => `De la lista ${nombreLista}: ${articulos(cantidad)}`;

/** Lo que se agrega a la confirmación de borrar un gasto que salió de una lista. */
export const textoAlBorrarCompra = (nombreLista: string, cantidad: number): string =>
  cantidad === 1 ? `Su artículo de ${nombreLista} vuelve a contar en la lista.` : `Sus ${cantidad} artículos de ${nombreLista} vuelven a contar en la lista.`;

/** El texto que acompaña a un artículo ya ligado, para que no dependa del color. */
export const TEXTO_EN_UN_GASTO = "En un gasto";

export const AVISO_COMPRA_REGISTRADA = "Compra registrada como gasto";
