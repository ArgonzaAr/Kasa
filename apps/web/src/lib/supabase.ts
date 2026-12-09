"use client";
import { crearCliente, type ClienteKasa } from "@kasa/compartido/db";

let cliente: ClienteKasa | null = null;

/** Cliente de Supabase del navegador. La sesión vive en localStorage. */
export function supabase(): ClienteKasa {
  if (!cliente) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const llave = process.env.NEXT_PUBLIC_SUPABASE_KEY;
    if (!url || !llave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY");
    cliente = crearCliente({ url, llavePublica: llave, almacenamiento: globalThis.localStorage });
  }
  return cliente;
}

export const urlDelSitio = (ruta: string) => `${window.location.origin}${ruta}`;
