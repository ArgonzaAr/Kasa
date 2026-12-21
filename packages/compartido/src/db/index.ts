import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./tipos.generados";
import { fetchConLimite } from "./limite";

export type { Database, Json } from "./tipos.generados";
export { LIMITE_PETICION_MS, MENSAJE_SIN_RESPUESTA, SinRespuesta, esRepetible, fetchConLimite } from "./limite";
export type ClienteKasa = SupabaseClient<Database>;

export interface OpcionesCliente {
  url: string;
  /** Llave pública (anon/publishable). La llave de servicio nunca va aquí. */
  llavePublica: string;
  /** Almacenamiento de la sesión: AsyncStorage en móvil, por defecto en web. */
  almacenamiento?: { getItem(k: string): Promise<string | null> | string | null; setItem(k: string, v: string): Promise<void> | void; removeItem(k: string): Promise<void> | void };
  detectarSesionEnUrl?: boolean;
  /** Milisegundos antes de cortar una petición que no responde (SPEC 06). 0 = sin límite. */
  limitePeticionMs?: number;
}

export function crearCliente(o: OpcionesCliente): ClienteKasa {
  return createClient<Database>(o.url, o.llavePublica, {
    // Sin límite, una conexión muerta en la red móvil deja la pantalla cargando minutos.
    ...(o.limitePeticionMs === 0 ? {} : { global: { fetch: fetchConLimite(undefined, o.limitePeticionMs) } }),
    auth: {
      storage: o.almacenamiento,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: o.detectarSesionEnUrl ?? false,
      // PKCE: las ligas de correo traen un código de un solo uso.
      flowType: "pkce",
    },
  });
}
