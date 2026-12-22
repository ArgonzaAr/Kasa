import { describe, expect, it } from "vitest";
import {
  agruparPorPagar, borradorDePago, confirmacionDeshacerPago, cuentaPorPagarNueva, detalleCuentaPorPagar, estadoEfectivo, resumenParaInicio,
  textoVencimiento, validarCuentaPorPagar, validarPago, type CuentaPorPagar,
} from "../src/dominio";

const HOY = "2026-12-22";
const c = (id: string, fechaLimite: string, o: Partial<CuentaPorPagar> = {}): CuentaPorPagar => ({
  id, nombre: id, montoCentavos: 62000, moneda: "MXN", fechaLimite, regla: null, avisoDias: 1, estado: "pendiente", gastoId: null,
  pagadaPor: null, pagadaEn: null, ...o,
});

describe("estado y vencimiento (RF-33)", () => {
  it("una pendiente con fecha pasada ya es Vencida", () => {
    expect(estadoEfectivo(c("a", "2026-12-21"), HOY)).toBe("vencida");
    expect(estadoEfectivo(c("a", HOY), HOY)).toBe("pendiente");
    expect(estadoEfectivo(c("a", "2026-12-01", { estado: "pagada" }), HOY)).toBe("pagada");
  });
  it("con palabras", () => {
    expect(textoVencimiento(c("a", HOY), HOY)).toBe("Vence hoy");
    expect(textoVencimiento(c("a", "2026-12-23"), HOY)).toBe("Vence mañana");
    expect(textoVencimiento(c("a", "2027-01-20"), HOY)).toBe("Vence el 20 de enero");
    expect(textoVencimiento(c("a", "2026-12-21"), HOY)).toBe("Venció ayer");
    expect(textoVencimiento(c("a", "2026-12-19"), HOY)).toBe("Venció hace 3 días");
    expect(textoVencimiento(c("a", "2026-12-20", { estado: "pagada", pagadaEn: "2026-12-18" }), HOY)).toBe("Pagada el 18 de diciembre");
    expect(detalleCuentaPorPagar(c("Luz", "2026-12-21", { regla: "mensual" }), HOY)).toBe("Vencida. Venció ayer. Cada mes");
  });
});

describe("agrupar y resumir (RF-30, RF-11)", () => {
  const cuentas = [
    c("Renta", "2027-01-01"), c("Luz", "2026-12-20"), c("Agua", "2026-12-24"), c("Gas", "2026-12-25"),
    c("Vieja", "2026-09-01", { estado: "pagada", pagadaEn: "2026-09-01" }), c("Reciente", "2026-12-10", { estado: "pagada", pagadaEn: "2026-12-10" }),
  ];
  it("vencidas, pendientes por fecha y pagadas de los últimos 60 días", () => {
    const g = agruparPorPagar(cuentas, HOY);
    expect(g.vencidas.map((x) => x.id)).toEqual(["Luz"]);
    expect(g.pendientes.map((x) => x.id)).toEqual(["Agua", "Gas", "Renta"]);
    expect(g.pagadas.map((x) => x.id)).toEqual(["Reciente"]);
  });
  it("Inicio: lo vencido y lo que vence en 7 días, hasta 5", () => {
    expect(resumenParaInicio(cuentas, HOY)).toEqual({ visibles: [cuentas[1], cuentas[2], cuentas[3]], mas: 0 });
    expect(resumenParaInicio(cuentas, HOY, 2).mas).toBe(1);
  });
});

describe("formularios", () => {
  it("validar una cuenta por pagar", () => {
    const b = { ...cuentaPorPagarNueva(HOY), nombre: "Luz", monto: "620" };
    expect(b.avisoDias).toBe(1);
    expect(validarCuentaPorPagar(b)).toBeNull();
    expect(validarCuentaPorPagar({ ...b, nombre: " " })).toMatch(/qué hay que pagar/);
    expect(validarCuentaPorPagar({ ...b, monto: "0" })).toMatch(/mayor a cero/);
    expect(validarCuentaPorPagar({ ...b, fechaLimite: "2026-12-01" })).toBeNull();
  });
  it("el pago: yo, hoy, el monto, Casa y registrar el gasto (RN-12)", () => {
    const b = borradorDePago({ yo: "luis", cuenta: c("Luz", HOY), categorias: [{ id: "k", nombre: "Casa", icono: "casa" }], hoy: HOY });
    expect(b).toEqual({ pagoId: "luis", fecha: HOY, monto: "620.00", cuentaId: null, registrarGasto: true, categoriaId: "k" });
    expect(validarPago(b, HOY)).toBeNull();
    expect(validarPago({ ...b, fecha: "2026-12-23" }, HOY)).toMatch(/futura/);
  });
  it("deshacer dice qué se borra", () => {
    expect(confirmacionDeshacerPago({ nombre: "Luz", gastoId: "g", regla: "mensual" }))
      .toBe("¿Deshacer el pago de Luz? Se borra el gasto que se registró. La siguiente se borra si nadie la ha cambiado. No se puede deshacer.");
  });
});
