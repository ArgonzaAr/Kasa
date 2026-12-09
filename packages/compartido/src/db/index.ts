import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./tipos.generados";

export type { Database } from "./tipos.generados";
export type ClienteKasa = SupabaseClient<Database>;

export interface OpcionesCliente {
  url: string;
  /** Llave pública (anon/publishable). La llave de servicio nunca va aquí. */
  llavePublica: string;
  /** Almacenamiento de la sesión: AsyncStorage en móvil, por defecto en web. */
  almacenamiento?: { getItem(k: string): Promise<string | null> | string | null; setItem(k: string, v: string): Promise<void> | void; removeItem(k: string): Promise<void> | void };
  detectarSesionEnUrl?: boolean;
}

export function crearCliente(o: OpcionesCliente): ClienteKasa {
  return createClient<Database>(o.url, o.llavePublica, {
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
