// Avisos (SPEC 05). La llama pg_cron cada minuto (privado.llamar_avisos) con la llave
// en el encabezado `apikey`. Tres pasos, todos con la llave de servicio:
//   1. recordatorios que llegaron a su hora → avisos (public.avisos_preparar);
//   2. avisos pendientes → Expo Push, en tandas de 100 (public.avisos_por_enviar);
//   3. recibos de Expo de hace más de 15 minutos → borrar los teléfonos que ya no existen.
// La lógica de qué avisar y a quién vive en la base; aquí solo se habla con Expo.
import { createClient } from "npm:@supabase/supabase-js@2";

const EXPO = (Deno.env.get("EXPO_PUSH_URL") || "https://exp.host/--/api/v2/push").replace(/\/+$/, "");
const TANDA = 100;
const TANDA_RECIBOS = 1000;

const responder = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json" } });
// Bitácora del servidor: nunca tokens ni llaves.
const registrar = (paso: string, detalle: unknown) => console.error(`[avisos] ${paso}: ${detalle instanceof Error ? detalle.message : JSON.stringify(detalle)}`);

/** Iguales sin dar pistas por el tiempo de comparación. */
function iguales(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** La llave de quien llama: la de Vault (AVISOS_LLAVE) en kasa-dev o la de servicio en local. */
function autorizado(req: Request): boolean {
  const recibida = req.headers.get("apikey") ?? req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return [Deno.env.get("AVISOS_LLAVE"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")].some((l) => !!l && iguales(recibida, l));
}

async function expo(ruta: "send" | "getReceipts", cuerpo: unknown): Promise<{ data?: unknown; errors?: unknown }> {
  const cabeceras: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  const token = Deno.env.get("EXPO_ACCESS_TOKEN");
  if (token) cabeceras.Authorization = `Bearer ${token}`;
  // Un reintento ante 429 o 5xx; si vuelve a fallar, la siguiente corrida no lo repite (el aviso ya está en la bandeja).
  for (let intento = 0; ; intento++) {
    const r = await fetch(`${EXPO}/${ruta}`, { method: "POST", headers: cabeceras, body: JSON.stringify(cuerpo) });
    if (r.ok) return await r.json();
    if (intento === 0 && (r.status === 429 || r.status >= 500)) {
      await new Promise((h) => setTimeout(h, 1000));
      continue;
    }
    throw new Error(`Expo respondió ${r.status}`);
  }
}

interface PorEnviar {
  aviso_id: string;
  titulo: string;
  cuerpo: string | null;
  datos: Record<string, unknown> | null;
  dispositivos: { id: string; token: string }[] | null;
}
interface Mensaje {
  aviso: string;
  dispositivo: string;
  push: Record<string, unknown>;
}
type Ticket = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };

Deno.serve(async (req) => {
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);
  if (!autorizado(req)) return responder({ error: "No autorizado" }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const resumen = { preparados: 0, enviados: 0, errores: 0, recibos: 0 };

  // 1. Recordatorios vencidos → avisos.
  const preparados = await db.rpc("avisos_preparar");
  if (preparados.error) registrar("preparar recordatorios", preparados.error);
  else resumen.preparados = preparados.data ?? 0;

  // 2. Avisos pendientes → Expo Push. Ya quedaron marcados en la base al tomarlos.
  const pendientes = await db.rpc("avisos_por_enviar", { p_limite: 500 });
  if (pendientes.error) registrar("tomar avisos", pendientes.error);
  const mensajes: Mensaje[] = ((pendientes.data ?? []) as PorEnviar[]).flatMap((a) =>
    (a.dispositivos ?? []).map((d) => ({
      aviso: a.aviso_id,
      dispositivo: d.id,
      push: {
        to: d.token,
        title: a.titulo,
        body: a.cuerpo ?? undefined,
        data: { ...(a.datos ?? {}), avisoId: a.aviso_id },
        sound: "default",
        channelId: "kasa",
        priority: "high",
      },
    }))
  );
  for (let i = 0; i < mensajes.length; i += TANDA) {
    const tanda = mensajes.slice(i, i + TANDA);
    let tickets: Ticket[] = [];
    try {
      const r = await expo("send", tanda.map((m) => m.push));
      tickets = (r.data as Ticket[] | undefined) ?? [];
      if (r.errors) registrar("Expo rechazó la tanda", r.errors);
    } catch (e) {
      registrar("mandar a Expo", e);
    }
    const envios = tanda.map((m, j) => {
      const t = tickets[j];
      const ok = t?.status === "ok";
      if (ok) resumen.enviados++;
      else resumen.errores++;
      return {
        aviso: m.aviso,
        dispositivo: m.dispositivo,
        ticket: ok ? t.id : null,
        estado: ok ? "enviado" : "error",
        detalle: t && t.status === "error" ? (t.details?.error ?? t.message ?? "error") : t ? null : "sin respuesta de Expo",
      };
    });
    const r = await db.rpc("avisos_registrar_envios", { p_envios: envios });
    if (r.error) registrar("guardar envíos", r.error);
  }

  // 3. Recibos: lo que Expo ya entregó o no pudo entregar.
  const porRevisar = await db.rpc("avisos_por_revisar", { p_limite: TANDA_RECIBOS });
  if (porRevisar.error) registrar("tomar tickets", porRevisar.error);
  const ids = ((porRevisar.data ?? []) as { ticket: string }[]).map((t) => t.ticket);
  if (ids.length) {
    try {
      const r = await expo("getReceipts", { ids });
      const recibos = Object.entries((r.data as Record<string, Ticket> | undefined) ?? {}).map(([ticket, rc]) => ({
        ticket,
        estado: rc.status === "ok" ? "ok" : "error",
        detalle: rc.status === "error" ? (rc.details?.error ?? rc.message ?? "error") : null,
      }));
      resumen.recibos = recibos.length;
      const g = await db.rpc("avisos_registrar_recibos", { p_recibos: recibos });
      if (g.error) registrar("guardar recibos", g.error);
    } catch (e) {
      registrar("leer recibos de Expo", e);
    }
  }

  return responder(resumen);
});
