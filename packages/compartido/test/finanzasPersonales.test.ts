import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { borrarMovimiento, crearMovimiento, editarMovimiento, leerMovimientosDelMes, obtenerMovimiento } from "../src/datos";
import type { ClienteKasa, Database } from "../src/db";
import {
  borradorDeMovimiento, conTipo, detalleMovimiento, iconoMovimiento, montoConSigno, movimientoNuevo, movimientosPorDia,
  nombreCategoriaPersonal, resumirPersonal, textoDiferencia, validarMovimiento, type MovimientoPersonal,
} from "../src/dominio";

const HOY = "2026-12-18";
const mov = (x: Partial<MovimientoPersonal> = {}): MovimientoPersonal => ({
  id: "m1", tipo: "gasto", categoria: "comida", montoCentavos: 8550, moneda: "MXN", fecha: HOY, nota: null, creadoEn: new Date("2026-12-18T18:00:00Z"), ...x,
});

describe("formulario", () => {
  const b = { ...movimientoNuevo(HOY), monto: "850" };

  it("solo pide el monto: gasto de hoy en Otros", () => {
    expect(movimientoNuevo(HOY)).toEqual({ tipo: "gasto", monto: "", categoria: "otros", fecha: HOY, nota: "" });
    expect(validarMovimiento(b, HOY)).toBeNull();
  });

  it.each([
    [{ monto: "" }, "Escribe el monto."],
    [{ monto: "abc" }, "Escribe el monto con números"],
    [{ monto: "0" }, "mayor a cero"],
    [{ monto: "10000000" }, "$9,999,999.99"],
    [{ fecha: "" }, "Elige la fecha."],
    [{ fecha: "2026-02-30" }, "Elige la fecha."],
    [{ fecha: "2026-12-19" }, "no puede ser futura"],
    [{ nota: "a".repeat(201) }, "hasta 200"],
  ])("rechaza %o", (cambio, mensaje) => {
    expect(validarMovimiento({ ...b, ...cambio }, HOY)).toContain(mensaje);
  });

  it("acepta el tope exacto", () => expect(validarMovimiento({ ...b, monto: "9,999,999.99" }, HOY)).toBeNull());

  it("al cambiar de tipo elige Otros y conserva lo demás", () => {
    const comida = { ...b, categoria: "comida", nota: "x" };
    expect(conTipo(comida, "ingreso")).toEqual({ ...comida, tipo: "ingreso", categoria: "otros" });
    expect(conTipo(comida, "gasto")).toBe(comida);
  });

  it("editar parte de lo guardado", () => {
    expect(borradorDeMovimiento(mov({ montoCentavos: 8505, categoria: "ya-no-existe" }))).toEqual({ tipo: "gasto", monto: "85.05", categoria: "otros", fecha: HOY, nota: "" });
  });
});

describe("ver el mes", () => {
  it("suma ingresos, gastos y diferencia", () => {
    const r = resumirPersonal([mov({ tipo: "ingreso", montoCentavos: 1_000_000 }), mov({ montoCentavos: 700_000 }), mov({ montoCentavos: 70_000 })]);
    expect(r).toEqual({ ingresosCentavos: 1_000_000, gastosCentavos: 770_000, diferenciaCentavos: 230_000 });
    expect(textoDiferencia(r.diferenciaCentavos)).toBe("Te quedan $2,300.00");
    expect(textoDiferencia(-45_000)).toBe("Gastaste $450.00 más de lo que entró");
    expect(textoDiferencia(0)).toBe("Saliste a mano");
  });

  it("agrupa por día, lo más reciente primero", () => {
    const dias = movimientosPorDia([
      mov({ id: "a", fecha: "2026-12-01" }), mov({ id: "b" }), mov({ id: "c", creadoEn: new Date("2026-12-18T20:00:00Z") }),
    ]);
    expect(dias.map((d) => [d.fecha, d.movimientos.map((m) => m.id)])).toEqual([[HOY, ["c", "b"]], ["2026-12-01", ["a"]]]);
  });

  it("dice con texto y signo si entró o salió", () => {
    expect(montoConSigno(mov())).toBe("−$85.50");
    expect(montoConSigno(mov({ tipo: "ingreso" }))).toBe("+$85.50");
    expect(detalleMovimiento(mov({ nota: "Café" }))).toBe("Gasto. Café");
    expect(nombreCategoriaPersonal("ingreso", "sueldo")).toBe("Sueldo");
    expect(nombreCategoriaPersonal("ingreso", "comida")).toBe("Otros");
    expect(nombreCategoriaPersonal("gasto", null)).toBe("Otros");
    expect(iconoMovimiento(mov())).toBe("comida");
    expect(iconoMovimiento(mov({ categoria: "ya-no-existe" }))).toBe("otros");
    expect(iconoMovimiento(mov({ tipo: "ingreso", categoria: "sueldo" }))).toBe("finanzas");
  });
});

/** Cliente real con la red simulada: anota lo pedido y responde lo que se le diga. */
function clienteFalso(responder: (url: URL) => unknown, estado = 200) {
  const pedidas: { url: URL; metodo: string; cuerpo: unknown; prefer: string }[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (entrada, init) => {
        const url = new URL(entrada instanceof Request ? entrada.url : entrada);
        pedidas.push({ url, metodo: init?.method ?? "GET", cuerpo: init?.body ? JSON.parse(String(init.body)) : null, prefer: new Headers(init?.headers).get("Prefer") ?? "" });
        return new Response(JSON.stringify(responder(url)), { status: estado, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  return { db, pedidas };
}
const fila = { id: "m1", tipo: "gasto", categoria: "comida", monto_centavos: 8550, moneda: "MXN", fecha: HOY, nota: null, creado_en: "2026-12-18T18:00:00+00:00" };
const borrador = { ...movimientoNuevo(HOY), monto: "85.50", categoria: "comida", nota: "  " };

describe("datos", () => {
  it("lee el mes completo, en páginas, y solo lo mío", async () => {
    const { db, pedidas } = clienteFalso((u) => (u.searchParams.get("offset") === "1000" ? [fila] : Array.from({ length: 1000 }, () => fila)));
    expect(await leerMovimientosDelMes(db, "u1", "2026-12")).toHaveLength(1001);
    expect(pedidas).toHaveLength(2);
    expect(pedidas[0]!.url.searchParams.get("usuario_id")).toBe("eq.u1");
    expect(pedidas[0]!.url.searchParams.getAll("fecha")).toEqual(["gte.2026-12-01", "lt.2027-01-01"]);
  });

  it("el alta lleva su id y se puede repetir sin duplicar", async () => {
    const { db, pedidas } = clienteFalso(() => fila);
    expect(await crearMovimiento(db, { id: "m1", usuarioId: "u1", borrador, hoy: HOY })).toEqual(mov());
    expect(pedidas[0]!.prefer).toContain("resolution=merge-duplicates");
    expect(pedidas[0]!.cuerpo).toEqual({ id: "m1", usuario_id: "u1", tipo: "gasto", categoria: "comida", monto_centavos: 8550, fecha: HOY, nota: null });
  });

  it("no manda nada si el formulario tiene un problema", async () => {
    const { db, pedidas } = clienteFalso(() => fila);
    await expect(crearMovimiento(db, { id: "m1", usuarioId: "u1", borrador: { ...borrador, monto: "0" }, hoy: HOY })).rejects.toThrow("mayor a cero");
    expect(pedidas).toHaveLength(0);
  });

  it("editar o borrar uno que ya no existe avisa y no lo revive", async () => {
    const { db, pedidas } = clienteFalso(() => []);
    await expect(editarMovimiento(db, { id: "m1", borrador, hoy: HOY })).rejects.toThrow("Este movimiento ya no existe.");
    await expect(borrarMovimiento(db, "m1")).rejects.toThrow("Este movimiento ya no existe.");
    expect(pedidas.map((p) => p.metodo)).toEqual(["PATCH", "DELETE"]);
  });

  it("una dirección mal escrita es un movimiento que no existe", async () => {
    const { db } = clienteFalso(() => ({ message: "invalid input syntax for type uuid", code: "22P02" }), 400);
    expect(await obtenerMovimiento(db, "x")).toBeNull();
  });
});

describe("Avance del mes (SPEC 20)", async () => {
  const { avanceDelMes } = await import("../src/dominio");
  it("qué parte de lo que entró ya se gastó, sin pasar de 100", () => {
    expect(avanceDelMes({ ingresosCentavos: 1_000_000, gastosCentavos: 770_000 })).toBeCloseTo(77);
    expect(avanceDelMes({ ingresosCentavos: 100, gastosCentavos: 300 })).toBe(100);
  });
  it("sin ingresos, no hay avance", () => {
    expect(avanceDelMes({ ingresosCentavos: 0, gastosCentavos: 500 })).toBeNull();
  });
});
