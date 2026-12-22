import { describe, expect, it } from "vitest";
import { confirmacionBorrarAsignacion, dineroNuevo, historialMenor, textoMovimientoMenor, textoSaldoMenor, validarDinero, type Gasto } from "../src/dominio";

const HOY = "2026-12-22";
const SOFI = "sofi";

describe("saldo del Menor (RF-40, RF-41)", () => {
  it("con palabras, también si se pasó", () => {
    expect(textoSaldoMenor(15000, true)).toBe("Te quedan $150.00");
    expect(textoSaldoMenor(15000, false)).toBe("Le quedan $150.00");
    expect(textoSaldoMenor(-2000, true)).toBe("Te pasaste por $20.00");
    expect(textoSaldoMenor(-2000, false)).toBe("Se pasó por $20.00");
  });
});

describe("dar dinero", () => {
  it("Domingo por defecto; monto, concepto y fecha", () => {
    const b = { ...dineroNuevo(HOY), monto: "200" };
    expect(b.concepto).toBe("Domingo");
    expect(validarDinero(b, HOY)).toBeNull();
    expect(validarDinero({ ...b, monto: "" }, HOY)).toMatch(/cuánto/);
    expect(validarDinero({ ...b, concepto: " " }, HOY)).toMatch(/para qué/);
    expect(validarDinero({ ...b, fecha: "2026-12-23" }, HOY)).toMatch(/futura/);
  });
  it("borrar dice qué pasa con el saldo", () => {
    expect(confirmacionBorrarAsignacion({ concepto: "Domingo", montoCentavos: 20000 }, "Sofía"))
      .toBe("¿Borrar Domingo de $200.00 para Sofía? Su saldo baja esa cantidad. No se puede deshacer.");
  });
});

describe("historial", () => {
  const g = (id: string, pago: string, para: string | null, monto: number, nota: string, fecha: string): Gasto => ({
    id, montoCentavos: monto, moneda: "MXN", categoriaId: null, pagoUsuarioId: pago, beneficiarioId: para, creadoPor: pago, fecha, nota,
    creadoEn: new Date(`${fecha}T12:00:00Z`),
  });
  const asignaciones = [{ id: "a1", menorId: SOFI, montoCentavos: 20000, concepto: "Domingo", fecha: "2026-12-20", creadoPor: "ana", creadoEn: new Date("2026-12-20T10:00:00Z") }];
  const gastos = [g("g1", SOFI, SOFI, 5000, "Papelería", "2026-12-21"), g("g2", "luis", SOFI, 30000, "Uniforme", "2026-12-22"), g("g3", "luis", null, 100, "Otra", "2026-12-22")];
  it("lo recibido, lo que gastó y lo que le compraron, lo más reciente primero", () => {
    const h = historialMenor({ menorId: SOFI, asignaciones, gastos, categorias: [], paraElMenor: true });
    expect(h.map((m) => [m.tipo, m.texto, m.monto])).toEqual([
      ["compraron", "Te compraron: Uniforme", "$300.00, no baja tu dinero"],
      ["gasto", "Papelería", "−$50.00"],
      ["recibio", "Domingo", "+$200.00"],
    ]);
    expect(textoMovimientoMenor(h[2]!)).toBe("Recibió +$200.00: Domingo");
  });
  it("visto por un adulto", () => {
    expect(historialMenor({ menorId: SOFI, asignaciones: [], gastos, categorias: [], paraElMenor: false })[0]?.texto).toBe("Le compraron: Uniforme");
  });
});
