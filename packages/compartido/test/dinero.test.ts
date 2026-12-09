import { describe, expect, it } from "vitest";
import { centavosDesdeTexto, dinero, dividirIguales, dividirPorcentaje, formatear, sumar, total } from "../src/dinero";

describe("Dinero (RN-08, RN-09)", () => {
  it("convierte texto a centavos sin flotante", () => {
    expect(centavosDesdeTexto("1,234.50")).toBe(123450);
    expect(centavosDesdeTexto("$85")).toBe(8500);
    expect(centavosDesdeTexto("85.5")).toBe(8550);
    expect(centavosDesdeTexto("0.1")).toBe(10);
    expect(centavosDesdeTexto("12.345")).toBeNull();
    expect(centavosDesdeTexto("abc")).toBeNull();
    expect(centavosDesdeTexto("-5")).toBeNull();
  });

  it("suma 0.10 + 0.20 exactamente", () => {
    expect(sumar(dinero(10), dinero(20)).centavos).toBe(30);
  });

  it("formatea en es-MX", () => {
    expect(formatear(dinero(123450))).toBe("$1,234.50");
    expect(formatear(dinero(10100))).toBe("$101.00");
  });

  it("$1,000 entre 3: el centavo extra va a quien pagó", () => {
    expect(dividirIguales(100000, 3, 0)).toEqual([33334, 33333, 33333]);
    expect(dividirIguales(100000, 3, 2)).toEqual([33333, 33333, 33334]);
  });

  it("las partes siempre suman el total", () => {
    for (const t of [1, 7, 99, 100001, 123457]) {
      for (const n of [1, 2, 3, 4, 7]) {
        expect(dividirIguales(t, n, n - 1).reduce((a, b) => a + b, 0)).toBe(t);
      }
    }
  });

  it("divide por porcentaje y exige 100 %", () => {
    expect(dividirPorcentaje(100000, [60, 40], 0)).toEqual([60000, 40000]);
    expect(dividirPorcentaje(1001, [33.33, 33.33, 33.34], 1).reduce((a, b) => a + b, 0)).toBe(1001);
    expect(() => dividirPorcentaje(1000, [50, 40])).toThrow();
  });

  it("no mezcla monedas", () => {
    expect(() => sumar(dinero(1), { centavos: 1, moneda: "USD" as never })).toThrow();
    expect(total([dinero(2800 * 2), dinero(4500)]).centavos).toBe(10100);
  });
});
