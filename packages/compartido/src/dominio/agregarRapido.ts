/**
 * Agregar con formularios rápidos (SPEC 15, prototipo), igual en móvil y web: los días y las
 * horas que se ofrecen, cómo se arma cada borrador y los textos del aviso al guardar.
 */
import type { BorradorEvento } from "../datos/calendario";
import { centavosDesdeTexto, dinero, formatear } from "../dinero";
import { claveDia } from "./calendario";
import type { BorradorMovimiento } from "./finanzasPersonales";
import { borradorNuevo, type BorradorGasto, type Categoria } from "./gastos";
import type { Rol } from "./roles";

/** Hoy y los 7 días siguientes, como chips: "Hoy", "Mañana", "Jue 24"... */
export function diasRapidos(hoy: Date): { clave: string; texto: string; diaSemana: string; numero: number }[] {
  return Array.from({ length: 8 }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i, 12);
    const diaSemana = d.toLocaleDateString("es-MX", { weekday: "short" }).replace(".", "");
    const corto = diaSemana.charAt(0).toLocaleUpperCase("es") + diaSemana.slice(1);
    return { clave: claveDia(d), texto: i === 0 ? "Hoy" : i === 1 ? "Mañana" : `${corto} ${d.getDate()}`, diaSemana: corto, numero: d.getDate() };
  });
}

/** Las horas del prototipo. "todo" es Todo el día. */
export const HORAS_RAPIDAS: readonly { clave: string; texto: string }[] = [
  { clave: "todo", texto: "Todo el día" },
  { clave: "10:00", texto: "10:00" },
  { clave: "16:00", texto: "16:00" },
  { clave: "19:00", texto: "19:00" },
];

/** Un evento rápido: familiar, sin aviso, de una hora (o de todo el día). */
export function eventoRapido(o: { titulo: string; dia: string; hora: string }): BorradorEvento {
  const [a, m, d] = o.dia.split("-").map(Number) as [number, number, number];
  const todoElDia = o.hora === "todo";
  const [h, min] = todoElDia ? [12, 0] : (o.hora.split(":").map(Number) as [number, number]);
  const inicio = new Date(a, m - 1, d, h, min);
  return {
    titulo: o.titulo, tipo: "evento", inicio, fin: todoElDia ? null : new Date(inicio.getTime() + 60 * 60 * 1000), todoElDia,
    visibilidad: "familiar", anticipacion: "ninguno",
  };
}

/** Un gasto rápido de la casa: de hoy, para toda la casa, con lo que se escribió. */
export function gastoRapidoDeLaCasa(o: { yo: string; rol: Rol; categorias: readonly Categoria[]; hoy: string; monto: string; enQue: string; categoriaId: string | null; pagoId: string }): BorradorGasto {
  const base = borradorNuevo({ yo: o.yo, rol: o.rol, categorias: o.categorias, hoy: o.hoy });
  return { ...base, monto: o.monto, nota: o.enQue, categoriaId: o.categoriaId ?? base.categoriaId, pagoUsuarioId: base.beneficiarioId === o.yo ? o.yo : o.pagoId };
}

/** Un gasto rápido mío: la categoría de la casa se lleva a la personal con la misma clave (comida, casa...). */
export function gastoRapidoMio(o: { hoy: string; monto: string; enQue: string; categoria: Categoria | undefined }): BorradorMovimiento {
  return { tipo: "gasto", monto: o.monto, categoria: o.categoria?.icono ?? "otros", fecha: o.hoy, nota: o.enQue };
}

/** "Para quién lo ve" debajo del gasto rápido. */
export const ayudaGastoRapido = (mio: boolean): string =>
  mio ? "Solo tú lo ves. No cambia las cuentas de la familia." : "La familia lo ve en Finanzas, De la casa.";

/** Los avisos al guardar (prototipo). */
export const avisoGastoRapido = (monto: string): string => `Gasto de ${formatear(dinero(centavosDesdeTexto(monto) ?? 0))} guardado`;
export function avisoEventoRapido(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number) as [number, number, number];
  return `Guardado en el calendario para el ${new Date(a, m - 1, d, 12).toLocaleDateString("es-MX", { weekday: "long", day: "numeric" })}`;
}
export const avisoArticuloRapido = (texto: string, lista: string): string => `Agregaste «${texto.trim()}» a ${lista}`;
export const AVISO_NOTA_RAPIDA = "Nota guardada. La ve toda la familia.";

/** Las listas como chips: primero las de Compras, luego las demás, por nombre. */
export const ordenarListasRapidas = <T extends { tipo: string; nombre: string }>(listas: readonly T[]): T[] =>
  [...listas].sort((a, b) => Number(b.tipo === "compras") - Number(a.tipo === "compras") || a.nombre.localeCompare(b.nombre, "es"));
