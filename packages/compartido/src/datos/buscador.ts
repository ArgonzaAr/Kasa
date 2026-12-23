/**
 * Buscador del portal (SPEC 22). Una sola llamada a `buscar`, que corre con los permisos de
 * quien busca: lo que no puede ver en su sección tampoco sale aquí. Lanza ErrorKasa en español.
 */
import { MENSAJE_SIN_RESPUESTA, type ClienteKasa, type Json } from "../db";
import { MONEDAS_V1, type Moneda } from "../dinero";
import {
  ordenarEventos, SIN_RESULTADOS, textoParaBuscar,
  type ResultadoEvento, type ResultadoGasto, type ResultadoNota, type ResultadosBusqueda,
} from "../dominio/buscador";
import { ErrorKasa } from "./familia";

type Fila = Record<string, unknown>;
const esFila = (x: unknown): x is Fila => typeof x === "object" && x !== null && !Array.isArray(x);
const filas = (v: unknown): Fila[] => (Array.isArray(v) ? (v as unknown[]).filter(esFila) : []);
const cadena = (v: unknown): string => (typeof v === "string" ? v : "");
const textoONulo = (v: unknown): string | null => (typeof v === "string" ? v : null);
const aMoneda = (m: unknown): Moneda => MONEDAS_V1.find((x) => x === m) ?? "MXN";

const aNota = (f: Fila): ResultadoNota => ({
  id: cadena(f.id), titulo: cadena(f.titulo), visibilidad: f.visibilidad === "personal" ? "personal" : "familiar",
  fijada: f.fijada === true, actualizadoEn: cadena(f.actualizado_en),
});
const aEvento = (f: Fila): ResultadoEvento => ({
  id: cadena(f.id), titulo: cadena(f.titulo), inicio: cadena(f.inicio), fin: textoONulo(f.fin), todoElDia: f.todo_el_dia === true,
});
const aGasto = (f: Fila): ResultadoGasto => ({
  id: cadena(f.id), nota: textoONulo(f.nota), categoria: textoONulo(f.categoria), montoCentavos: Number(f.monto_centavos ?? 0),
  moneda: aMoneda(f.moneda), fecha: cadena(f.fecha),
});

/** Convierte la respuesta de `buscar` ({ notas, eventos, gastos }); los eventos van en su orden. */
export function resultadosDeRespuesta(respuesta: Json, ahora: Date = new Date()): ResultadosBusqueda {
  const r: Fila = esFila(respuesta) ? respuesta : {};
  return {
    notas: filas(r.notas).map(aNota),
    eventos: ordenarEventos(filas(r.eventos).map(aEvento), ahora),
    gastos: filas(r.gastos).map(aGasto),
  };
}

/** Notas, eventos y gastos que coinciden con `texto`, hasta 5 de cada uno. Con menos de 2 letras, nada. */
export async function buscar(db: ClienteKasa, texto: string): Promise<ResultadosBusqueda> {
  const buscado = textoParaBuscar(texto);
  if (!buscado) return SIN_RESULTADOS;
  const { data, error } = await db.rpc("buscar", { texto: buscado });
  if (error) {
    if (error.message?.includes(MENSAJE_SIN_RESPUESTA)) throw new ErrorKasa(MENSAJE_SIN_RESPUESTA, "sin_respuesta");
    // Las reglas de la función ya vienen en español.
    if (error.code === "22023") throw new ErrorKasa(`${error.message}.`, error.code);
    throw new ErrorKasa("No pudimos buscar. Vuelve a intentarlo.", error.code);
  }
  return resultadosDeRespuesta(data);
}
