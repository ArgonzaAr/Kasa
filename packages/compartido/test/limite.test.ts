import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { esRepetible, fetchConLimite, MENSAJE_SIN_RESPUESTA, SinRespuesta } from "../src/db";

/** Un fetch que nunca responde (conexión muerta) hasta que lo cancelan. */
function colgado() {
  const llamadas: string[] = [];
  const f = vi.fn((entrada: RequestInfo | URL, init?: RequestInit) => {
    llamadas.push(String(entrada));
    return new Promise<Response>((_, rechazar) => {
      init?.signal?.addEventListener("abort", () => rechazar(new DOMException("abortado", "AbortError")));
    });
  }) as unknown as typeof fetch;
  return { f, llamadas };
}

const URL_BASE = "https://kasa.supabase.co";

describe("fetchConLimite", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("responde normal si la red contesta a tiempo", async () => {
    const base = vi.fn(async () => new Response("[]", { status: 200 })) as unknown as typeof fetch;
    const r = await fetchConLimite(base, 1000)(`${URL_BASE}/rest/v1/evento`);
    expect(r.status).toBe(200);
  });

  it("corta un alta que no responde y no la repite (podría duplicarse)", async () => {
    const { f, llamadas } = colgado();
    const p = fetchConLimite(f, 1000)(`${URL_BASE}/rest/v1/nota`, { method: "POST", body: "{}" });
    const fallo = expect(p).rejects.toThrow(MENSAJE_SIN_RESPUESTA);
    await vi.advanceTimersByTimeAsync(1000);
    await fallo;
    expect(llamadas).toHaveLength(1);
  });

  it("repite una vez una lectura o guardar_evento, y luego se rinde", async () => {
    for (const [url, metodo] of [[`${URL_BASE}/rest/v1/evento?select=*`, "GET"], [`${URL_BASE}/rest/v1/rpc/guardar_evento`, "POST"]] as const) {
      const { f, llamadas } = colgado();
      const p = fetchConLimite(f, 1000)(url, { method: metodo });
      const fallo = expect(p).rejects.toBeInstanceOf(SinRespuesta);
      await vi.advanceTimersByTimeAsync(2000);
      await fallo;
      expect(llamadas).toHaveLength(2);
    }
  });

  it("la segunda vez puede salir bien", async () => {
    let n = 0;
    const base = vi.fn((_e: RequestInfo | URL, init?: RequestInit) => (++n === 1
      ? new Promise<Response>((_, rechazar) => init?.signal?.addEventListener("abort", () => rechazar(new Error("abortado"))))
      : Promise.resolve(new Response("{}", { status: 200 })))) as unknown as typeof fetch;
    const p = fetchConLimite(base, 1000)(`${URL_BASE}/rest/v1/rpc/guardar_evento`, { method: "POST" });
    await vi.advanceTimersByTimeAsync(1000);
    expect((await p).status).toBe(200);
  });

  it("si quien llama cancela, se cancela de verdad y no se repite", async () => {
    const { f, llamadas } = colgado();
    const control = new AbortController();
    const p = fetchConLimite(f, 1000)(`${URL_BASE}/rest/v1/evento`, { signal: control.signal });
    const fallo = expect(p).rejects.toThrow("abortado");
    control.abort();
    await fallo;
    expect(llamadas).toHaveLength(1);
  });

  it("no limita Storage (subir una foto puede tardar)", async () => {
    const { f } = colgado();
    let resuelto = false;
    void fetchConLimite(f, 1000)(`${URL_BASE}/storage/v1/object/avatares/x.jpg`, { method: "POST" }).catch(() => { resuelto = true; });
    await vi.advanceTimersByTimeAsync(5000);
    expect(resuelto).toBe(false);
  });
});

describe("esRepetible", () => {
  it("lecturas y guardar_evento sí; altas, cambios y Auth no", () => {
    expect(esRepetible(`${URL_BASE}/rest/v1/nota`, "GET")).toBe(true);
    expect(esRepetible(`${URL_BASE}/rest/v1/rpc/guardar_evento`, "POST")).toBe(true);
    expect(esRepetible(`${URL_BASE}/rest/v1/rpc/guardar_gasto`, "POST")).toBe(true);
    expect(esRepetible(`${URL_BASE}/rest/v1/rpc/guardar_liquidacion`, "POST")).toBe(true);
    expect(esRepetible(`${URL_BASE}/rest/v1/rpc/registrar_compra`, "POST")).toBe(true);
    expect(esRepetible(`${URL_BASE}/rest/v1/nota`, "POST")).toBe(false);
    expect(esRepetible(`${URL_BASE}/rest/v1/nota?id=eq.1`, "PATCH")).toBe(false);
    expect(esRepetible(`${URL_BASE}/rest/v1/rpc/aceptar_invitacion`, "POST")).toBe(false);
    expect(esRepetible(`${URL_BASE}/auth/v1/token?grant_type=refresh_token`, "POST")).toBe(false);
    expect(esRepetible(`${URL_BASE}/auth/v1/user`, "GET")).toBe(false);
  });
});
