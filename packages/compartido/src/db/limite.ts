/**
 * Tiempo máximo para cada petición a Supabase (SPEC 06). En Android, una conexión que
 * quedó muerta en la red móvil hace esperar a `fetch` minutos, hasta que el sistema se
 * rinde. Con un límite, la petición se corta y, si es seguro, se repite una vez por una
 * conexión nueva; si no, falla con un error claro en lugar de dejar la pantalla cargando.
 */

/** Milisegundos antes de cortar una petición que no responde. */
export const LIMITE_PETICION_MS = 20_000;

/** El error que ve la pantalla cuando una petición no respondió a tiempo. */
export const MENSAJE_SIN_RESPUESTA = "No hubo respuesta. Revisa tu conexión y vuelve a intentarlo.";

export class SinRespuesta extends Error {
  constructor() {
    super(MENSAJE_SIN_RESPUESTA);
    this.name = "SinRespuesta";
  }
}

/** RPC que se pueden repetir sin duplicar nada (llevan su propio id). */
const RPC_REPETIBLES = ["guardar_evento", "guardar_gasto", "guardar_liquidacion", "registrar_compra", "guardar_movimiento", "transferir", "guardar_cuenta_por_pagar", "pagar_cuenta", "dar_dinero"];

const urlDe = (entrada: RequestInfo | URL): string =>
  typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;

/** ¿Se puede repetir sin efectos dobles? Lecturas y las RPC repetibles. Nunca Auth. */
export function esRepetible(url: string, metodo: string): boolean {
  if (url.includes("/auth/v1/")) return false;
  if (metodo === "GET" || metodo === "HEAD") return true;
  return metodo === "POST" && RPC_REPETIBLES.some((r) => url.includes(`/rest/v1/rpc/${r}`));
}

/** Storage (subir la foto de perfil) puede tardar con mala señal: sin límite. */
const sinLimite = (url: string) => url.includes("/storage/v1/");

/**
 * `fetch` con tiempo máximo. Respeta la cancelación de quien llama: si quien llama cancela,
 * se cancela de verdad y no se reintenta.
 */
export function fetchConLimite(base: typeof fetch = (e, i) => fetch(e, i), limiteMs = LIMITE_PETICION_MS): typeof fetch {
  return async (entrada, init) => {
    const url = urlDe(entrada);
    const metodo = (init?.method ?? (typeof entrada === "object" && "method" in entrada ? entrada.method : "GET")).toUpperCase();
    if (sinLimite(url)) return base(entrada, init);

    const intentar = async (): Promise<Response> => {
      const control = new AbortController();
      const externa = init?.signal;
      if (externa?.aborted) control.abort();
      const alCancelar = () => control.abort();
      externa?.addEventListener("abort", alCancelar);
      let vencio = false;
      const reloj = setTimeout(() => {
        vencio = true;
        control.abort();
      }, limiteMs);
      try {
        return await base(entrada, { ...init, signal: control.signal });
      } catch (e) {
        if (vencio) throw new SinRespuesta();
        throw e;
      } finally {
        clearTimeout(reloj);
        externa?.removeEventListener("abort", alCancelar);
      }
    };

    try {
      return await intentar();
    } catch (e) {
      if (e instanceof SinRespuesta && esRepetible(url, metodo) && !init?.signal?.aborted) return intentar();
      throw e;
    }
  };
}
