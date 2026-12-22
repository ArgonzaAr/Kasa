import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { guardarPreferencia, listarAvisos, marcarLeidos, registrarDispositivo } from "../src/datos";
import { preferenciasCompletas, rutaDeAviso, textoSinLeer, tiposVisibles } from "../src/dominio";
import type { ClienteKasa, Database } from "../src/db";

/** Cliente real con la red simulada: guarda lo pedido y responde lo que se le diga. */
function clienteFalso(cuerpo: unknown, estado = 200) {
  const pedidas: { url: URL; metodo: string; cuerpo: string | null }[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, init) => {
        pedidas.push({ url: new URL(url instanceof Request ? url.url : url), metodo: init?.method ?? "GET", cuerpo: (init?.body as string) ?? null });
        return new Response(JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  return { db, pedidas };
}

const ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

describe("rutaDeAviso", () => {
  it("abre un evento, una lista o Mi familia", () => {
    expect(rutaDeAviso({ ruta: `/calendario/${ID}` })).toBe(`/calendario/${ID}`);
    expect(rutaDeAviso({ ruta: `/listas/${ID}` })).toBe(`/listas/${ID}`);
    expect(rutaDeAviso({ ruta: "/familia" })).toBe("/familia");
    expect(rutaDeAviso({ ruta: "/finanzas/saldos" })).toBe("/finanzas/saldos");
    expect(rutaDeAviso({ ruta: `/finanzas/por-pagar/${ID}` })).toBe(`/finanzas/por-pagar/${ID}`);
    expect(rutaDeAviso({ ruta: "/finanzas" })).toBe("/finanzas");
  });
  it("no sigue rutas desconocidas ni de otros sitios", () => {
    expect(rutaDeAviso({ ruta: "https://otro.sitio" })).toBeNull();
    expect(rutaDeAviso({ ruta: "/perfil/editar" })).toBeNull();
    expect(rutaDeAviso({ ruta: `/listas/${ID}/../../x` })).toBeNull();
    expect(rutaDeAviso(null)).toBeNull();
    expect(rutaDeAviso("texto")).toBeNull();
  });
});

describe("preferencias", () => {
  it("lo que no está guardado está activo", () => {
    expect(preferenciasCompletas({ lista: false })).toEqual({ recordatorio: true, pago: true, lista: false, liquidacion: true, familia: true });
  });
  it("Familia solo la ve quien administra", () => {
    expect(tiposVisibles("administrador")).toEqual(["recordatorio", "pago", "lista", "liquidacion", "familia"]);
    expect(tiposVisibles("miembro")).toEqual(["recordatorio", "pago", "lista", "liquidacion"]);
    expect(tiposVisibles("menor")).toEqual(["recordatorio", "lista"]);
  });
});

describe("textoSinLeer", () => {
  it("dice cuántos faltan, no solo con color", () => {
    expect(textoSinLeer([{ leido: true }])).toBe("Todo leído");
    expect(textoSinLeer([{ leido: false }, { leido: true }])).toBe("1 sin leer");
    expect(textoSinLeer([{ leido: false }, { leido: false }])).toBe("2 sin leer");
  });
});

describe("datos de avisos", () => {
  it("lista los avisos más nuevos con la pantalla que abren", async () => {
    const { db, pedidas } = clienteFalso([
      { id: "a1", tipo: "lista", titulo: "Súper", cuerpo: "Luis agregó Leche a Súper", datos: { ruta: `/listas/${ID}` }, leido: false,
        creado_en: "2026-12-18T10:00:00Z", actualizado_en: "2026-12-18T10:05:00Z" },
      { id: "a2", tipo: "otro", titulo: "?", cuerpo: null, datos: null, leido: false, creado_en: "2026-12-18T10:00:00Z", actualizado_en: "2026-12-18T10:00:00Z" },
    ]);
    const avisos = await listarAvisos(db);
    expect(avisos).toEqual([{ id: "a1", tipo: "lista", titulo: "Súper", cuerpo: "Luis agregó Leche a Súper", ruta: `/listas/${ID}`, leido: false,
      creadoEn: "2026-12-18T10:05:00Z" }]);
    expect(pedidas[0]!.url.searchParams.get("order")).toBe("actualizado_en.desc,id.asc");
    expect(pedidas[0]!.url.searchParams.get("limit")).toBe("30");
  });

  it("marca todo como leído o solo los que se digan", async () => {
    const { db, pedidas } = clienteFalso([], 200);
    await marcarLeidos(db);
    expect(pedidas[0]!.metodo).toBe("PATCH");
    expect(pedidas[0]!.url.searchParams.get("leido")).toBe("eq.false");
    await marcarLeidos(db, ["a1"]);
    expect(pedidas[1]!.url.searchParams.get("id")).toBe("in.(a1)");
    await marcarLeidos(db, []);
    expect(pedidas).toHaveLength(2);
  });

  it("guarda una preferencia sin duplicarla", async () => {
    const { db, pedidas } = clienteFalso([], 201);
    await guardarPreferencia(db, "u1", "lista", false);
    expect(pedidas[0]!.url.searchParams.get("on_conflict")).toBe("usuario_id,tipo");
    expect(JSON.parse(pedidas[0]!.cuerpo!)).toEqual({ usuario_id: "u1", tipo: "lista", activo: false });
  });

  it("explica en español si no se pudo registrar el teléfono", async () => {
    const { db } = clienteFalso({ message: "Dispositivo no válido", code: "22023" }, 400);
    await expect(registrarDispositivo(db, "x", "android")).rejects.toThrow("No pudimos activar los avisos en este teléfono.");
  });
});
