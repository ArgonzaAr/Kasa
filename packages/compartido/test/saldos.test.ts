import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { borrarLiquidacion, crearLiquidacion, hayDivisionesOPagos, leerSaldos, listarLiquidaciones } from "../src/datos";
import type { ClienteKasa, Database } from "../src/db";

/** Cliente real con la red simulada: guarda lo pedido y responde lo que diga `responder`. */
function clienteFalso(responder: (n: number, url: URL) => { cuerpo: unknown; estado?: number; rango?: string }) {
  const pedidas: { url: URL; metodo: string; cuerpo: Record<string, unknown> | null }[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, init) => {
        const p = { url: new URL(url instanceof Request ? url.url : url), metodo: init?.method ?? "GET", cuerpo: init?.body ? JSON.parse(String(init.body)) : null };
        pedidas.push(p);
        const r = responder(pedidas.length, p.url);
        return new Response(JSON.stringify(r.cuerpo), { status: r.estado ?? 200, headers: { "Content-Type": "application/json", ...(r.rango ? { "Content-Range": r.rango } : {}) } });
      },
    },
  });
  return { db, pedidas };
}

const HOY = "2026-12-21";
const fila = { id: "l1", paga_id: "ana", recibe_id: "luis", monto_centavos: 20000, moneda: "MXN", fecha: HOY, creado_por: "ana", creado_en: "2026-12-21T18:00:00+00:00" };

describe("datos de saldos", () => {
  it("lee los saldos que calcula la base", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: [{ debe_id: "ana", acreedor_id: "luis", monto_centavos: 20000 }] }));
    expect(await leerSaldos(db, "f1")).toEqual([{ debeId: "ana", acreedorId: "luis", montoCentavos: 20000 }]);
    expect(pedidas[0]!.url.pathname).toBe("/rest/v1/rpc/saldos_familia");
  });
  it("registra un pago en una sola llamada, con el monto en centavos", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: fila }));
    const pago = await crearLiquidacion(db, { id: "l1", familiaId: "f1", borrador: { pagaId: "ana", recibeId: "luis", monto: "200", fecha: HOY }, hoy: HOY });
    expect(pago).toMatchObject({ id: "l1", pagaId: "ana", recibeId: "luis", montoCentavos: 20000, creadoPor: "ana" });
    expect(pedidas[0]!.cuerpo).toEqual({ p_id: "l1", p_familia: "f1", p_paga: "ana", p_recibe: "luis", p_monto: 20000, p_fecha: HOY });
  });
  it("lo que no es válido no sale a la red", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: fila }));
    await expect(crearLiquidacion(db, { id: "l1", familiaId: "f1", borrador: { pagaId: "ana", recibeId: "ana", monto: "200", fecha: HOY }, hoy: HOY }))
      .rejects.toThrow(/personas distintas/);
    expect(pedidas).toHaveLength(0);
  });
  it("explica los errores en español", async () => {
    const con = (code: string, message: string) => clienteFalso(() => ({ estado: 400, cuerpo: { code, message } })).db;
    const datos = { id: "l1", familiaId: "f1", borrador: { pagaId: "ana", recibeId: "luis", monto: "200", fecha: HOY }, hoy: HOY };
    await expect(crearLiquidacion(con("42501", "new row violates row-level security"), datos)).rejects.toThrow("No tienes permiso para registrar pagos en esta familia.");
    await expect(crearLiquidacion(con("23514", "La liquidación es entre personas de la familia"), datos)).rejects.toThrow("La liquidación es entre personas de la familia.");
    await expect(crearLiquidacion(con("23514", 'violates check constraint "x"'), datos)).rejects.toThrow("No se pudo registrar el pago.");
  });
  it("historial completo y borrar", async () => {
    const { db } = clienteFalso(() => ({ cuerpo: [fila] }));
    expect((await listarLiquidaciones(db, "f1")).map((l) => l.id)).toEqual(["l1"]);
    const vacio = clienteFalso(() => ({ cuerpo: [], rango: "*/0" })).db;
    await expect(borrarLiquidacion(vacio, "l1")).rejects.toThrow(/ya no existe/);
  });
  it("la tarjeta aparece si hay divisiones o pagos", async () => {
    const conteo = (division: number, pagos: number) =>
      clienteFalso((_, url) => ({ cuerpo: [], rango: `*/${url.pathname.endsWith("/division") ? division : pagos}` })).db;
    expect(await hayDivisionesOPagos(conteo(0, 0), "f1")).toBe(false);
    expect(await hayDivisionesOPagos(conteo(2, 0), "f1")).toBe(true);
    expect(await hayDivisionesOPagos(conteo(0, 1), "f1")).toBe(true);
  });
});
